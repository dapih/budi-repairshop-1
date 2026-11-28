qw4

prompt:
the ontology of mobile/smartphone troubles diagnosing and repairment

---

answer:

Alright — we now descend from metaphysics into *engineering*. The design below translates the two core theses of the preceding essay into explicit modeling decisions:

1. **"Broken" is not an intrinsic property of a device** (Mol: multiplicity) → reified as a `FaultAssessment` indexed by *perspective*, *issuer*, *evidence*, and *time*. NFF is not the absence of fault; it is a verdict that can coexist with the user's report.
2. **"Death" is a jurisdiction** → `EOLAssessment` with restrictions on *who is entitled to issue* which death state. EOL states are **not pairwise disjoint** — this is what keeps the "donor board: technically alive, legally dead" case logically consistent.

---

# What Breaks When a Phone Breaks?

## The Ontology of Troubles, Diagnosis, and Smartphone Repair

Etymologically, diagnosis means "to know by distinguishing" (Greek: dia-gignōskein), and repair descends from the Latin reparare: "to make ready again." Read side by side, these two words amount to a complete philosophical program: distinguish in order to know; make ready in order to be again. And the phone — the most intimate yet most opaque prosthetic organ in the history of civilization — is the finest laboratory for carrying it out. The irony is familiar by now: a dead phone screen is the only truly honest mirror; Narcissus suddenly sees his own face, not his feed.

The question of "the ontology of troubles–diagnosis–repairment" actually splits into three: (1) what kind of entity a phone is; (2) what kind of entity "a fault" is; (3) what diagnosis and repair do to the being of the object — and who is entitled to decide. Steven J. Jackson, in his canonical essay "Rethinking Repair" (2014), calls broken world thinking an orientation that is "both normative and ontological": it makes claims about the nature of technology itself, not merely about how we use it . Let us trace these three axes.

---

## 1. Design decisions & reasoning architecture

- **Profile:** OWL 2 DL (SROIQ) — uses property chains, qualified restrictions, inverse-functional and asymmetric properties. For large production ABoxes: materialize via OWL 2 RL + SHACL; TBox consistency via HermiT/Pellet.
- **No punning:** states (death, perspective, polarity) are modeled as *individuals* of state-type classes; device classification is derived through `hasValue` + existential restrictions.
- **Optional alignments** (not imported, to keep the ontology self-contained): `Observation`↔`sosa:Observation`, `Assessment/issuedBy`↔`prov:Entity/prov:wasAttributedTo`, `Event`↔`prov:Activity`/`bfo:Process`, units↔QUDT.
- **Expressivity limits are handled in layers** — the part most diagnosis ontologies get wrong:

| Requirement | OWL 2 DL? | Solution |
|---|---|---|
| Literal threshold (`health < 80`) | ✅ datatype facet | Defined class |
| Cross-property comparison (`cost > value`) | ❌ | SWRL built-in / SPARQL |
| Absence (absence findings, NFF) | ❌ open-world | Reified `AbsenceObservation` + closed-world SHACL |
| Minting new individuals (verdicts, assessments) | ❌ SWRL heads cannot be existential | SPARQL `CONSTRUCT` |
| `causes` both transitive **and** asymmetric | ❌ SROIQ simple-property restriction | Split: `directlyCauses` (asymmetric) ⊑ `causes` (transitive) |
| Comparable OS versions | ❌ strings | Canonicalize to `apiLevel` (integer) |
| Temporal ("hibernation > 6 months") | ❌ | SPARQL `NOW()` + reified `validFrom` |

| Layer | Content | Tooling |
|---|---|---|
| **DL TBox** | taxonomy, defined classes, causal chains, jurisdiction restrictions | HermiT / Pellet |
| **SWRL (DL-safe, monotonic)** | thresholds, arithmetic, candidate classification | Drools / SWRLTab |
| **SPARQL CONSTRUCT + SHACL** | verdict minting, closed-world NFF, authority validation, acyclicity | RDF store + SHACL engine |

---

## 2. TBox — Backbone & properties

```turtle
@prefix sro:  <https://example.org/sro#> .
@prefix owl:  <http://www.w3.org/2002/07/owl#> .
@prefix rdf:  <http://www.w3.org/1999-02-22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd:  <http://www.w3.org/2001/XMLSchema#> .

<https://example.org/sro> a owl:Ontology ;
    owl:versionInfo "1.0.0" ;
    rdfs:comment "Smartphone Repair Ontology (SRO): an ontology of faults, diagnosis, and device end-of-life gradients. Assessments are reified; EOL states are jurisdiction-indexed."@en .

########## TOP-LEVEL PARTITION (pairwise disjoint) ##########
[] a owl:AllDisjointClasses ; owl:members (
    sro:MaterialEntity sro:DigitalEntity sro:Agent sro:InformationEntity
    sro:Fault sro:Symptom sro:Function sro:Norm sro:Identifier
    sro:Event sro:Procedure sro:StateType ) .

sro:MaterialEntity a owl:Class .
sro:Device         a owl:Class ; rdfs:subClassOf sro:MaterialEntity ; rdfs:label "Device"@en .
sro:Component      a owl:Class ; rdfs:subClassOf sro:MaterialEntity .
sro:Board          a owl:Class ; rdfs:subClassOf sro:Component .
sro:Display        a owl:Class ; rdfs:subClassOf sro:Component .
sro:Battery        a owl:Class ; rdfs:subClassOf sro:Component .
sro:CameraModule   a owl:Class ; rdfs:subClassOf sro:Component .
# Component types pairwise disjoint — required for the DonorCandidateComponent inference:
# with hasIMEI domain Board, a CameraModule provably cannot bear an IMEI.
[] a owl:AllDisjointClasses ; owl:members ( sro:Board sro:Display sro:Battery sro:CameraModule ) .
sro:Bond           a owl:Class ; rdfs:subClassOf sro:MaterialEntity .  # metallurgical bond
sro:MaterialAnomaly a owl:Class ; rdfs:subClassOf sro:MaterialEntity .
sro:Crack a owl:Class ; rdfs:subClassOf sro:MaterialAnomaly .
sro:Corrosion a owl:Class ; rdfs:subClassOf sro:MaterialAnomaly .
sro:SolderBridge a owl:Class ; rdfs:subClassOf sro:MaterialAnomaly .
sro:SwollenCell a owl:Class ; rdfs:subClassOf sro:MaterialAnomaly .
[] a owl:AllDisjointClasses ; owl:members ( sro:Crack sro:Corrosion sro:SolderBridge sro:SwollenCell ) .

# Digital entities: where relational faults live ("broken in the cloud, not in the pocket")
sro:DigitalEntity a owl:Class .
sro:Firmware a owl:Class ; rdfs:subClassOf sro:DigitalEntity .
sro:OperatingSystem a owl:Class ; rdfs:subClassOf sro:DigitalEntity .
sro:Application a owl:Class ; rdfs:subClassOf sro:DigitalEntity .
sro:Account a owl:Class ; rdfs:subClassOf sro:DigitalEntity .
sro:CloudService a owl:Class ; rdfs:subClassOf sro:DigitalEntity .
sro:RegistryRecord a owl:Class ; rdfs:subClassOf sro:DigitalEntity .  # IMEI registry entry, obsolete list
sro:Credential a owl:Class ; rdfs:subClassOf sro:DigitalEntity .

########## AGENTS & AUTHORITIES ##########
sro:Agent a owl:Class .
sro:Person a owl:Class ; rdfs:subClassOf sro:Agent .
sro:User a owl:Class ; rdfs:subClassOf sro:Person .
sro:Technician a owl:Class ; rdfs:subClassOf sro:Person .
sro:Organization a owl:Class ; rdfs:subClassOf sro:Agent .
sro:Manufacturer a owl:Class ; rdfs:subClassOf sro:Organization .
sro:Carrier a owl:Class ; rdfs:subClassOf sro:Organization .
sro:Regulator a owl:Class ; rdfs:subClassOf sro:Organization .
sro:RepairShop a owl:Class ; rdfs:subClassOf sro:Organization .
sro:Insurer a owl:Class ; rdfs:subClassOf sro:Organization .
sro:AppDeveloper a owl:Class ; rdfs:subClassOf sro:Organization .
sro:Recycler a owl:Class ; rdfs:subClassOf sro:Organization .
sro:SoftwareAgent a owl:Class ; rdfs:subClassOf sro:Agent .
sro:DiagnosticTool a owl:Class ; rdfs:subClassOf sro:SoftwareAgent .  # device self-diagnosis

########## INFORMATION, PROCEDURES, EVENTS, STATES ##########
sro:InformationEntity a owl:Class .
sro:Observation a owl:Class ; rdfs:subClassOf sro:InformationEntity .       # ~ sosa:Observation
sro:AbsenceObservation a owl:Class ; rdfs:subClassOf sro:Observation ;
    rdfs:comment "Instrumental finding that ASSERTS an absence (e.g., a 0 V rail). OWA: absence must be observed, never inferred from missing triples."@en .
sro:SymptomReport a owl:Class ; rdfs:subClassOf sro:InformationEntity .     # user anamnesis
sro:Assessment a owl:Class ; rdfs:subClassOf sro:InformationEntity .
sro:FaultAssessment a owl:Class ; rdfs:subClassOf sro:Assessment .
sro:EOLAssessment a owl:Class ; rdfs:subClassOf sro:Assessment .
sro:Verdict a owl:Class ; rdfs:subClassOf sro:Assessment .
sro:NFFVerdict a owl:Class ; rdfs:subClassOf sro:Verdict .
sro:CIDVerdict a owl:Class ; rdfs:subClassOf sro:Verdict .

sro:Procedure a owl:Class .
sro:DiagnosticProtocol a owl:Class ; rdfs:subClassOf sro:Procedure .
sro:CompletedProtocol a owl:Class ; rdfs:subClassOf sro:DiagnosticProtocol .
sro:RepairProcedure a owl:Class ; rdfs:subClassOf sro:Procedure .
sro:MaterialRestoration a owl:Class ; rdfs:subClassOf sro:RepairProcedure .
sro:Microsoldering a owl:Class ; rdfs:subClassOf sro:MaterialRestoration .
sro:PartReplacement a owl:Class ; rdfs:subClassOf sro:MaterialRestoration .
sro:SoftwareRestoration a owl:Class ; rdfs:subClassOf sro:RepairProcedure .
sro:Flashing a owl:Class ; rdfs:subClassOf sro:SoftwareRestoration .
sro:AuthorizationProcedure a owl:Class ; rdfs:subClassOf sro:RepairProcedure ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:requiresAuthorization ;
                      owl:someValuesFrom sro:Agent ] .   # no unlock without authority
sro:PairingProcedure a owl:Class ; rdfs:subClassOf sro:AuthorizationProcedure ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:requiresAuthorization ;
                      owl:someValuesFrom sro:Manufacturer ] .  # "digital transubstantiation"
sro:CredentialRecovery a owl:Class ; rdfs:subClassOf sro:AuthorizationProcedure .
sro:NormativeRestoration a owl:Class ; rdfs:subClassOf sro:RepairProcedure .
sro:BatteryReplacement a owl:Class ; rdfs:subClassOf sro:NormativeRestoration .

sro:Event a owl:Class .                                                    # ~ prov:Activity
sro:UsageEvent a owl:Class ; rdfs:subClassOf sro:Event .
sro:DropEvent a owl:Class ; rdfs:subClassOf sro:UsageEvent .
sro:WaterIngressEvent a owl:Class ; rdfs:subClassOf sro:UsageEvent .
sro:DiagnosticAct a owl:Class ; rdfs:subClassOf sro:Event .
sro:RepairAct a owl:Class ; rdfs:subClassOf sro:Event .
sro:BoardSwapAct a owl:Class ; rdfs:subClassOf sro:RepairAct ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:replacesPart ;
                      owl:someValuesFrom sro:Board ] .                     # Theseus: identity follows the board
sro:DisposalAct a owl:Class ; rdfs:subClassOf sro:Event .

sro:StateType a owl:Class .
sro:EOLStateType a owl:Class ; rdfs:subClassOf sro:StateType .
sro:Perspective a owl:Class ; rdfs:subClassOf sro:StateType .
sro:Polarity a owl:Class ; rdfs:subClassOf sro:StateType .
sro:FunctionalStatusType a owl:Class ; rdfs:subClassOf sro:StateType .
sro:MaterialStatusType a owl:Class ; rdfs:subClassOf sro:StateType .
sro:LockStateType a owl:Class ; rdfs:subClassOf sro:StateType .
sro:MeasuredProperty a owl:Class ; rdfs:subClassOf sro:StateType .

sro:Function a owl:Class ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:ascribedBy ;
                      owl:someValuesFrom sro:Agent ] .   # functions are always ASCRIBED (Houkes & Vermaas)
sro:Norm a owl:Class ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:ascribedBy ;
                      owl:someValuesFrom sro:Agent ] .   # norms, too, have an authority holder
sro:Identifier a owl:Class .
sro:IMEI a owl:Class ; rdfs:subClassOf sro:Identifier ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:imeiValue ;
        owl:someValuesFrom [ a rdfs:Datatype ; owl:onDatatype xsd:string ;
                             owl:withRestrictions ( [ xsd:length 15 ] ) ] ] .

########## OBJECT PROPERTIES ##########
sro:hasPart a owl:ObjectProperty, owl:TransitiveProperty ;
    rdfs:domain sro:MaterialEntity ; rdfs:range sro:MaterialEntity .
sro:partOf a owl:ObjectProperty ; owl:inverseOf sro:hasPart .
sro:hasBoard a owl:ObjectProperty, owl:FunctionalProperty ;
    rdfs:subPropertyOf sro:hasPart ; rdfs:domain sro:Device ; rdfs:range sro:Board .
sro:hasIMEI a owl:ObjectProperty, owl:FunctionalProperty, owl:InverseFunctionalProperty ;
    rdfs:domain sro:Board ; rdfs:range sro:IMEI .          # one IMEI, one board worldwide
sro:exhibitsFault a owl:ObjectProperty ;
    rdfs:domain [ a owl:Class ; owl:unionOf ( sro:Device sro:Component ) ] ;
    rdfs:range sro:Fault ;
    owl:propertyChainAxiom ( sro:hasPart sro:exhibitsFault ) .   # component faults propagate to the device
sro:exhibitsSymptom a owl:ObjectProperty ;
    rdfs:domain sro:Device ; rdfs:range sro:Symptom ;
    owl:propertyChainAxiom ( sro:exhibitsFault sro:manifestsAs ) .
sro:manifestsAs a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:Symptom .      # visible to the user
sro:indicatedBy a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:Observation .  # visible to the bench
sro:involvesPresence a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:MaterialAnomaly .
sro:involvesAbsence a owl:ObjectProperty ; rdfs:domain sro:Fault ;
    rdfs:range [ a owl:Class ; owl:unionOf ( sro:MaterialEntity sro:DigitalEntity ) ] .
sro:hasLocus a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:DigitalEntity .
sro:violatesNorm a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:Norm .
sro:affectsFunction a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:Function .
sro:blocksFunction   a owl:ObjectProperty ; rdfs:subPropertyOf sro:affectsFunction ; rdfs:domain sro:RelationalFault .
sro:impairsFunction  a owl:ObjectProperty ; rdfs:subPropertyOf sro:affectsFunction ; rdfs:domain sro:NormativeFault .
sro:destroysFunction a owl:ObjectProperty ; rdfs:subPropertyOf sro:affectsFunction .

# Causality: SROIQ forbids transitive+asymmetric on the same property → split into two tiers
sro:directlyCauses a owl:ObjectProperty, owl:AsymmetricProperty, owl:IrreflexiveProperty ;
    rdfs:subPropertyOf sro:causes .
sro:causes a owl:ObjectProperty, owl:TransitiveProperty .   # full acyclicity checked by SHACL (S4)

sro:hasObservation a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:Observation .
sro:observesProperty a owl:ObjectProperty ; rdfs:domain sro:Observation ; rdfs:range sro:MeasuredProperty .
sro:subjectOf a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:Assessment .
sro:assessesDevice a owl:ObjectProperty ; owl:inverseOf sro:subjectOf .
sro:assessedFault a owl:ObjectProperty ; rdfs:domain sro:FaultAssessment ; rdfs:range sro:Fault .
sro:hasPerspective a owl:ObjectProperty ; rdfs:domain sro:Assessment ; rdfs:range sro:Perspective .
sro:hasPolarity a owl:ObjectProperty ; rdfs:domain sro:FaultAssessment ; rdfs:range sro:Polarity .
sro:hasOutcome a owl:ObjectProperty ; rdfs:domain sro:EOLAssessment ; rdfs:range sro:EOLStateType .
sro:issuedBy a owl:ObjectProperty ; rdfs:domain sro:Assessment ; rdfs:range sro:Agent .
sro:basedOn a owl:ObjectProperty ; rdfs:domain sro:Assessment ;
    rdfs:range [ a owl:Class ; owl:unionOf
        ( sro:Observation sro:SymptomReport sro:CompletedProtocol sro:RegistryRecord ) ] .  # evidence union
sro:confirmedBy a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:DiagnosticAct .
sro:completedProtocol a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:CompletedProtocol .
sro:addressedVia a owl:ObjectProperty ; rdfs:domain sro:Fault ; rdfs:range sro:RepairProcedure .
sro:restoredVia     a owl:ObjectProperty ; rdfs:subPropertyOf sro:addressedVia ;
    rdfs:domain [ a owl:Class ; owl:unionOf ( sro:PositiveFault sro:PrivativeFault ) ] ;
    rdfs:range sro:MaterialRestoration .
sro:unlockedVia     a owl:ObjectProperty ; rdfs:subPropertyOf sro:addressedVia ;
    rdfs:domain sro:RelationalFault ; rdfs:range sro:AuthorizationProcedure .
sro:renormalizedVia a owl:ObjectProperty ; rdfs:subPropertyOf sro:addressedVia ;
    rdfs:domain sro:NormativeFault ; rdfs:range sro:NormativeRestoration .
sro:requiresAuthorization a owl:ObjectProperty ; rdfs:domain sro:Procedure ; rdfs:range sro:Agent .
sro:targetsFault a owl:ObjectProperty ; rdfs:domain sro:Procedure ; rdfs:range sro:Fault .
sro:controlledBy a owl:ObjectProperty ; rdfs:domain sro:DigitalEntity ; rdfs:range sro:Agent .
sro:ascribedBy a owl:ObjectProperty ;
    rdfs:domain [ a owl:Class ; owl:unionOf ( sro:Function sro:Norm ) ] ; rdfs:range sro:Agent .
sro:installedApp a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:Application .
sro:hasFunctionalStatus a owl:ObjectProperty ; rdfs:domain sro:MaterialEntity ; rdfs:range sro:FunctionalStatusType .
sro:hasMaterialStatus a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:MaterialStatusType .
sro:hasLockState a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:LockStateType .
sro:underwent a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:Event .
sro:replacesPart a owl:ObjectProperty ; rdfs:domain sro:Event ; rdfs:range sro:Component .
sro:quotedBy a owl:ObjectProperty ; rdfs:domain sro:Device ; rdfs:range sro:RepairShop .

########## DATATYPE PROPERTIES ##########
sro:hasResultValue a owl:DatatypeProperty ; rdfs:domain sro:Observation ; rdfs:range xsd:decimal .
sro:batteryHealthPct a owl:DatatypeProperty ; rdfs:domain sro:Device ;   # materialized view of an Observation
    rdfs:range [ a rdfs:Datatype ; owl:onDatatype xsd:integer ;
                 owl:withRestrictions ( [ xsd:minInclusive 0 ] [ xsd:maxInclusive 100 ] ) ] .
sro:estimatedRepairCost a owl:DatatypeProperty ; rdfs:domain sro:Device ; rdfs:range xsd:decimal .
sro:replacementValue a owl:DatatypeProperty ; rdfs:domain sro:Device ; rdfs:range xsd:decimal .
sro:maxSupportedApi a owl:DatatypeProperty ; rdfs:domain sro:Device ; rdfs:range xsd:integer .
sro:requiresMinApi a owl:DatatypeProperty ; rdfs:domain sro:Application ; rdfs:range xsd:integer .
sro:confidence a owl:DatatypeProperty ; rdfs:domain sro:Assessment ;
    rdfs:range [ a rdfs:Datatype ; owl:onDatatype xsd:decimal ;
                 owl:withRestrictions ( [ xsd:minInclusive 0 ] [ xsd:maxInclusive 1 ] ) ] .
sro:assessedAt a owl:DatatypeProperty ; rdfs:domain sro:Assessment ; rdfs:range xsd:dateTime .
sro:occurredAt a owl:DatatypeProperty ; rdfs:domain sro:Event ; rdfs:range xsd:dateTime .
sro:imeiValue a owl:DatatypeProperty ; rdfs:domain sro:IMEI ; rdfs:range xsd:string .
sro:credentialPresent a owl:DatatypeProperty ; rdfs:domain sro:Device ; rdfs:range xsd:boolean .

########## STATE INDIVIDUALS (controlled vocabulary) ##########
sro:technicalDeath sro:clinicalDeath sro:economicDeath sro:legalDeath
sro:corporateDeath sro:socialDeath sro:ecologicalDeath sro:hibernation a sro:EOLStateType .
[] a owl:AllDifferent ; owl:members ( sro:technicalDeath sro:clinicalDeath sro:economicDeath
    sro:legalDeath sro:corporateDeath sro:socialDeath sro:ecologicalDeath sro:hibernation ) .
# CRITICAL NOTE: device classes bearing EOL states are NOT made disjoint.
# One device may be dead in several jurisdictions at once (the donor-board case).

sro:userLifeworld sro:benchClinic a sro:Perspective .
[] a owl:AllDifferent ; owl:members ( sro:userLifeworld sro:benchClinic ) .
sro:affirmed sro:denied sro:inconclusive a sro:Polarity .
[] a owl:AllDifferent ; owl:members ( sro:affirmed sro:denied sro:inconclusive ) .
sro:functional sro:degraded sro:nonFunctional a sro:FunctionalStatusType .
[] a owl:AllDifferent ; owl:members ( sro:functional sro:degraded sro:nonFunctional ) .
sro:intact sro:damaged a sro:MaterialStatusType .
[] a owl:AllDifferent ; owl:members ( sro:intact sro:damaged ) .
sro:activationLocked sro:frpLocked sro:carrierLocked sro:unlocked a sro:LockStateType .
sro:batteryHealth sro:railVoltage sro:bootIntegrity a sro:MeasuredProperty .
sro:noPower sro:intermittentReboot sro:crackedDisplay sro:slowPerformance a sro:Symptom .
sro:telephony sro:touchInput sro:charging sro:dataAccess a sro:Function .
sro:batteryHealthNorm a sro:Norm ; sro:ascribedBy sro:manufacturerApple .
```

---

## 3. TBox — Fault taxonomy (§2): four modalities as defined classes

```turtle
########## FAULT: a reified condition, not a boolean flag ##########
sro:Fault a owl:Class ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:affectsFunction ;
                      owl:someValuesFrom sro:Function ] .   # no "broken" without a violated function

# --- (1) POSITIVE: presence of an unwanted entity ---
sro:PositiveFault a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Fault
        [ a owl:Restriction ; owl:onProperty sro:involvesPresence ;
          owl:someValuesFrom sro:MaterialAnomaly ] ) ] .

# --- (2) PRIVATIVE: absence of a required entity (privatio boni) ---
sro:PrivativeFault a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Fault
        [ a owl:Restriction ; owl:onProperty sro:involvesAbsence ;
          owl:someValuesFrom owl:Thing ] ) ] ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty sro:indicatedBy ;
                      owl:someValuesFrom sro:AbsenceObservation ] .  # instrumental evidence required

# --- (3) RELATIONAL: the locus is in the network, not in the device's matter ---
sro:RelationalFault a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Fault
        [ a owl:Restriction ; owl:onProperty sro:hasLocus ;
          owl:someValuesFrom sro:DigitalEntity ] ) ] ;
    rdfs:subClassOf
        [ a owl:Restriction ; owl:onProperty sro:hasLocus ;
          owl:allValuesFrom [ a owl:Class ; owl:unionOf
              ( sro:Account sro:CloudService sro:RegistryRecord sro:Application ) ] ] ,
        [ a owl:Restriction ; owl:onProperty sro:unlockedVia ;
          owl:someValuesFrom sro:AuthorizationProcedure ] .  # relational repair = repair of authority

# --- (4) NORMATIVE: violation of a norm/threshold (Canguilhem) ---
sro:NormativeFault a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Fault
        [ a owl:Restriction ; owl:onProperty sro:violatesNorm ;
          owl:someValuesFrom sro:Norm ] ) ] .

# Modalities are pairwise disjoint: one fault, one mode of being.
# Mixed cases (swollen cell → throttling) are modeled as CAUSAL CHAINS between faults.
[] a owl:AllDisjointClasses ; owl:members
    ( sro:PositiveFault sro:PrivativeFault sro:RelationalFault sro:NormativeFault ) .

########## TAXONOMY LEAVES + causal signatures (someValuesFrom pattern) ##########
sro:CrackFault a owl:Class ; rdfs:subClassOf sro:PositiveFault ,
    [ a owl:Restriction ; owl:onProperty sro:involvesPresence ; owl:someValuesFrom sro:Crack ] .
sro:CorrosionFault a owl:Class ; rdfs:subClassOf sro:PositiveFault ,
    [ a owl:Restriction ; owl:onProperty sro:involvesPresence ; owl:someValuesFrom sro:Corrosion ] ,
    [ a owl:Restriction ; owl:onProperty sro:causes ; owl:someValuesFrom sro:MissingRailFault ] .
sro:SolderBridgeFault a owl:Class ; rdfs:subClassOf sro:PositiveFault ,
    [ a owl:Restriction ; owl:onProperty sro:involvesPresence ; owl:someValuesFrom sro:SolderBridge ] .
sro:SwollenCellFault a owl:Class ; rdfs:subClassOf sro:PositiveFault ,
    [ a owl:Restriction ; owl:onProperty sro:involvesPresence ; owl:someValuesFrom sro:SwollenCell ] ,
    [ a owl:Restriction ; owl:onProperty sro:causes ; owl:someValuesFrom sro:ThrottlingFault ] .

sro:MissingRailFault a owl:Class ; rdfs:subClassOf sro:PrivativeFault ,
    [ a owl:Restriction ; owl:onProperty sro:manifestsAs ; owl:hasValue sro:noPower ] .
sro:ColdJointFault a owl:Class ; rdfs:subClassOf sro:PrivativeFault ,
    [ a owl:Restriction ; owl:onProperty sro:involvesAbsence ; owl:someValuesFrom sro:Bond ] .
sro:CorruptedBitFault a owl:Class ; rdfs:subClassOf sro:PrivativeFault .

sro:ActivationLockFault a owl:Class ; rdfs:subClassOf sro:RelationalFault ,
    [ a owl:Restriction ; owl:onProperty sro:hasLocus ; owl:someValuesFrom sro:Account ] ,
    [ a owl:Restriction ; owl:onProperty sro:blocksFunction ; owl:hasValue sro:dataAccess ] .
sro:FRPFault a owl:Class ; rdfs:subClassOf sro:RelationalFault ,
    [ a owl:Restriction ; owl:onProperty sro:hasLocus ; owl:someValuesFrom sro:Account ] .
sro:BlacklistFault a owl:Class ; rdfs:subClassOf sro:RelationalFault ,
    [ a owl:Restriction ; owl:onProperty sro:hasLocus ; owl:someValuesFrom sro:RegistryRecord ] ,
    [ a owl:Restriction ; owl:onProperty sro:blocksFunction ; owl:hasValue sro:telephony ] .
sro:CarrierLockFault a owl:Class ; rdfs:subClassOf sro:RelationalFault .
sro:IncompatibilityFault a owl:Class ; rdfs:subClassOf sro:RelationalFault ,
    [ a owl:Restriction ; owl:onProperty sro:hasLocus ; owl:someValuesFrom sro:Application ] .

sro:BatteryWearFault a owl:Class ; rdfs:subClassOf sro:NormativeFault ,
    [ a owl:Restriction ; owl:onProperty sro:violatesNorm ; owl:hasValue sro:batteryHealthNorm ] ,
    [ a owl:Restriction ; owl:onProperty sro:renormalizedVia ; owl:someValuesFrom sro:BatteryReplacement ] .
sro:ThrottlingFault a owl:Class ; rdfs:subClassOf sro:NormativeFault ,
    [ a owl:Restriction ; owl:onProperty sro:manifestsAs ; owl:hasValue sro:slowPerformance ] .
sro:LagFault a owl:Class ; rdfs:subClassOf sro:NormativeFault .

# DL abduction pattern: literal thresholds via datatype facets (legal in OWL 2!)
sro:LowBatteryHealthReading a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Observation
        [ a owl:Restriction ; owl:onProperty sro:observesProperty ; owl:hasValue sro:batteryHealth ]
        [ a owl:Restriction ; owl:onProperty sro:hasResultValue ;
          owl:someValuesFrom [ a rdfs:Datatype ; owl:onDatatype xsd:integer ;
                               owl:withRestrictions ( [ xsd:maxExclusive 80 ] ) ] ] ) ] .
sro:BatteryWornDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:hasObservation ;
          owl:someValuesFrom sro:LowBatteryHealthReading ] ) ] .
```

---

## 4. TBox — Death gradient (§4): jurisdictions as issuer restrictions

| State | Issuing authority (Agent class) | Criterion | Layer |
|---|---|---|---|
| `technicalDeath` | Technician / RepairShop | bench protocol completed, boot failure | DL + SHACL |
| `clinicalDeath` | DiagnosticTool / Technician | health < threshold | facet + SWRL R1 |
| `economicDeath` | RepairShop / Insurer | cost > value | SWRL R2 + CONSTRUCT |
| `legalDeath` | Carrier / Regulator / Manufacturer | blacklist, activation lock | DL |
| `corporateDeath` | Manufacturer | obsolete list, update EOL | DL |
| `socialDeath` | AppDeveloper | minApi > maxApi | SWRL R3 |
| `ecologicalDeath` | Recycler | DisposalAct occurred | DL |
| `hibernation` | User | no usage > N months | temporal SPARQL |

```turtle
########## DEFINED CLASSES: death = a verdict by a legitimate authority, not an intrinsic property ##########
sro:LegallyDeadDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:subjectOf ; owl:someValuesFrom
            [ a owl:Class ; owl:intersectionOf ( sro:EOLAssessment
                [ a owl:Restriction ; owl:onProperty sro:hasOutcome ; owl:hasValue sro:legalDeath ]
                [ a owl:Restriction ; owl:onProperty sro:issuedBy ; owl:someValuesFrom
                    [ a owl:Class ; owl:unionOf ( sro:Carrier sro:Regulator sro:Manufacturer ) ] ] ) ] ] ) ] .

sro:CorporateDeadDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:subjectOf ; owl:someValuesFrom
            [ a owl:Class ; owl:intersectionOf ( sro:EOLAssessment
                [ a owl:Restriction ; owl:onProperty sro:hasOutcome ; owl:hasValue sro:corporateDeath ]
                [ a owl:Restriction ; owl:onProperty sro:issuedBy ; owl:someValuesFrom sro:Manufacturer ] ) ] ] ) ] .

sro:TechnicallyDeadDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:subjectOf ; owl:someValuesFrom
            [ a owl:Class ; owl:intersectionOf ( sro:EOLAssessment
                [ a owl:Restriction ; owl:onProperty sro:hasOutcome ; owl:hasValue sro:technicalDeath ]
                [ a owl:Restriction ; owl:onProperty sro:issuedBy ; owl:someValuesFrom
                    [ a owl:Class ; owl:unionOf ( sro:Technician sro:RepairShop ) ] ]
                [ a owl:Restriction ; owl:onProperty sro:basedOn ; owl:someValuesFrom sro:CompletedProtocol ] ) ] ] ) ] .

sro:ClinicallyDegradedDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:subjectOf ; owl:someValuesFrom
            [ a owl:Class ; owl:intersectionOf ( sro:EOLAssessment
                [ a owl:Restriction ; owl:onProperty sro:hasOutcome ; owl:hasValue sro:clinicalDeath ]
                [ a owl:Restriction ; owl:onProperty sro:issuedBy ; owl:someValuesFrom
                    [ a owl:Class ; owl:unionOf ( sro:DiagnosticTool sro:Technician ) ] ] ) ] ] ) ] .

sro:EconomicallyDeadDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:subjectOf ; owl:someValuesFrom
            [ a owl:Class ; owl:intersectionOf ( sro:EOLAssessment
                [ a owl:Restriction ; owl:onProperty sro:hasOutcome ; owl:hasValue sro:economicDeath ]
                [ a owl:Restriction ; owl:onProperty sro:issuedBy ; owl:someValuesFrom
                    [ a owl:Class ; owl:unionOf ( sro:RepairShop sro:Insurer ) ] ] ) ] ] ) ] .
# DL↔rules interplay: SWRL R2 asserts this class → the reasoner infers an anonymous witness;
# SPARQL CONSTRUCT then MATERIALIZES the assessment with an IRI, issuer, and timestamp.

sro:EcologicallyDeadDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:underwent ; owl:someValuesFrom sro:DisposalAct ] ) ] .

sro:HibernatingDevice a owl:Class ; rdfs:subClassOf sro:Device .            # primitive; populated by temporal SPARQL
sro:SociallyUnsupportedDevice a owl:Class ; rdfs:subClassOf sro:Device .    # primitive; SWRL R3
sro:RelationallyLockedDevice a owl:Class ; rdfs:subClassOf sro:Device .     # primitive; SWRL R5
sro:SuspectedPrivativeFaultDevice a owl:Class ; rdfs:subClassOf sro:Device . # primitive; SWRL R6

########## CROSS-JURISDICTION CONSEQUENCES (the heart of §4) ##########
# Donor component: technically healthy, part of a legally-dead device,
# AND not an identity carrier (an IMEI-bearing board must NOT be donated).
sro:IdentityBearingComponent a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Component
        [ a owl:Restriction ; owl:onProperty sro:hasIMEI ; owl:someValuesFrom sro:IMEI ] ) ] .

sro:DonorCandidateComponent a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Component
        [ a owl:Class ; owl:complementOf sro:IdentityBearingComponent ]
        [ a owl:Restriction ; owl:onProperty sro:hasFunctionalStatus ; owl:hasValue sro:functional ]
        [ a owl:Restriction ; owl:onProperty sro:partOf ; owl:someValuesFrom sro:LegallyDeadDevice ] ) ] .

# Technically alive, economically dead → refurbish candidate
sro:RefurbishCandidateDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:EconomicallyDeadDevice
        [ a owl:Class ; owl:complementOf sro:TechnicallyDeadDevice ] ) ] .

# Mol's multiplicity: broken for the user, healthy for the clinic — CONSISTENT, not contradictory
sro:DisputedDevice a owl:Class ; owl:equivalentClass
    [ a owl:Class ; owl:intersectionOf ( sro:Device
        [ a owl:Restriction ; owl:onProperty sro:subjectOf ; owl:someValuesFrom
            [ a owl:Class ; owl:intersectionOf ( sro:FaultAssessment
                [ a owl:Restriction ; owl:onProperty sro:hasPerspective ; owl:hasValue sro:userLifeworld ]
                [ a owl:Restriction ; owl:onProperty sro:hasPolarity ; owl:hasValue sro:affirmed ] ) ] ]
        [ a owl:Restriction ; owl:onProperty sro:subjectOf ; owl:someValuesFrom
            [ a owl:Class ; owl:intersectionOf ( sro:FaultAssessment
                [ a owl:Restriction ; owl:onProperty sro:hasPerspective ; owl:hasValue sro:benchClinic ]
                [ a owl:Restriction ; owl:onProperty sro:hasPolarity ; owl:hasValue sro:denied ] ) ] ] ) ] .

sro:NFFVerdict rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty sro:hasPerspective ; owl:hasValue sro:benchClinic ] ,
    [ a owl:Restriction ; owl:onProperty sro:basedOn ; owl:someValuesFrom sro:CompletedProtocol ] .
# There is NO axiom NFF → device healthy. NFF is an epistemic verdict, not an ontological statement.

sro:manufacturerApple a sro:Manufacturer .
```

---

## 5. SWRL layer (DL-safe, monotonic — classification & linking only, no minting)

```text
R1  Clinical (threshold):
    Device(?d) ^ batteryHealthPct(?d,?h) ^ swrlb:lessThan(?h,80)
    → ClinicallyDegradedDevice(?d)            # assessment witness inferred by DL; materialized via CONSTRUCT

R2  Economic (cross-property arithmetic — impossible in DL):
    Device(?d) ^ estimatedRepairCost(?d,?c) ^ replacementValue(?d,?v)
    ^ swrlb:greaterThan(?c,?v)
    → EconomicallyDeadDevice(?d)

R3  Social (versions canonicalized to integers):
    Device(?d) ^ installedApp(?d,?a) ^ maxSupportedApi(?d,?x)
    ^ requiresMinApi(?a,?y) ^ swrlb:greaterThan(?y,?x)
    → SociallyUnsupportedDevice(?d)

R4  Relational repair authority ("who is entitled"):
    RelationalFault(?f) ^ hasLocus(?f,?l) ^ controlledBy(?l,?o)
    ^ targetsFault(?p,?f) ^ RepairProcedure(?p)
    → requiresAuthorization(?p,?o)

R5  Relationally locked:
    Device(?d) ^ hasLockState(?d,sro:activationLocked) ^ credentialPresent(?d,false)
    → RelationallyLockedDevice(?d)            # primitive class ⊑ Device

R6  Privative candidate (lightweight abduction):
    Device(?d) ^ hasObservation(?d,?o) ^ AbsenceObservation(?o)
    ^ observesProperty(?o,sro:railVoltage) ^ hasResultValue(?o,?v) ^ swrlb:equal(?v,0)
    → SuspectedPrivativeFaultDevice(?d)       # primitive; confirmation = DiagnosticAct + Fault individual
```

*Note: fault→symptom and component→device propagation are **not** duplicated as rules — already handled by TBox property chains (more efficient, processed by the reasoner).*

---

## 6. SPARQL CONSTRUCT layer (minting) + SHACL (closed-world & validation)

```sparql
# C1 — Materialize the economic-death assessment (SWRL may not create individuals)
PREFIX sro: <https://example.org/sro#>
PREFIX ex:  <https://example.org/data#>
CONSTRUCT {
  ?a a sro:EOLAssessment ; sro:assessesDevice ?d ;
     sro:hasOutcome sro:economicDeath ; sro:issuedBy ?shop ; sro:assessedAt ?now .
}
WHERE {
  ?d sro:estimatedRepairCost ?c ; sro:replacementValue ?v ; sro:quotedBy ?shop .
  FILTER (?c > ?v)
  BIND (NOW() AS ?now)
  BIND (IRI(CONCAT(STR(ex:), "eol-econ-", STRUUID())) AS ?a)
}
```

```turtle
@prefix sh: <http://www.w3.org/ns/shacl#> .

# S1 — Assessment completeness (W3C n-ary pattern): without evidence & issuer, it is not an assessment
sro:FaultAssessmentShape a sh:NodeShape ; sh:targetClass sro:FaultAssessment ;
    sh:property [ sh:path sro:assessesDevice ; sh:minCount 1 ; sh:maxCount 1 ] ,
                [ sh:path sro:assessedFault  ; sh:minCount 1 ; sh:maxCount 1 ] ,
                [ sh:path sro:hasPerspective ; sh:minCount 1 ; sh:maxCount 1 ;
                  sh:in ( sro:userLifeworld sro:benchClinic ) ] ,
                [ sh:path sro:issuedBy ; sh:minCount 1 ; sh:maxCount 1 ] ,
                [ sh:path sro:basedOn  ; sh:minCount 1 ] ,
                [ sh:path sro:assessedAt ; sh:minCount 1 ; sh:datatype xsd:dateTime ] .

# S2 — Jurisdiction: DL merely "stays silent and declines to classify" (OWA); SHACL REJECTS explicitly
sro:EOLAuthorityShape a sh:NodeShape ; sh:targetClass sro:EOLAssessment ;
    sh:sparql [ sh:message "Legal death may only be issued by a Carrier/Regulator/Manufacturer."@en ;
        sh:select """SELECT $this WHERE {
            $this <https://example.org/sro#hasOutcome> <https://example.org/sro#legalDeath> ;
                  <https://example.org/sro#issuedBy> ?a .
            FILTER NOT EXISTS { ?a a ?t .
                FILTER (?t IN (<https://example.org/sro#Carrier>,
                               <https://example.org/sro#Regulator>,
                               <https://example.org/sro#Manufacturer>)) } }""" ] .

# S3 — Closed-world gate for privative faults: absence requires instrumental evidence
sro:PrivativeEvidenceShape a sh:NodeShape ; sh:targetClass sro:PrivativeFault ;
    sh:sparql [ sh:message "A PrivativeFault must be indicatedBy at least one AbsenceObservation."@en ;
        sh:select """SELECT $this WHERE {
            FILTER NOT EXISTS { $this <https://example.org/sro#indicatedBy> ?o .
                                ?o a <https://example.org/sro#AbsenceObservation> } }""" ] .

# S4 — Full causal acyclicity (cannot be guaranteed in SROIQ on a transitive property)
sro:CausalAcyclicityShape a sh:NodeShape ; sh:targetClass sro:Fault ;
    sh:sparql [ sh:message "Causal cycle detected along the causes chain."@en ;
        sh:select """SELECT $this WHERE {
            $this <https://example.org/sro#causes>+ $this }""" ] .

# S5 — NFF as a SHACL-SPARQL rule: completed protocol ∧ no confirmed fault → verdict
sro:NFFRuleShape a sh:NodeShape ; sh:targetClass sro:Device ;
    sh:rule [ a sh:SPARQLRule ;
        sh:construct """CONSTRUCT {
            $this <https://example.org/sro#subjectOf> ?v .
            ?v a <https://example.org/sro#NFFVerdict> ;
               <https://example.org/sro#hasPerspective> <https://example.org/sro#benchClinic> ;
               <https://example.org/sro#basedOn> ?p ;
               <https://example.org/sro#assessedAt> ?now . }
        WHERE {
            $this <https://example.org/sro#completedProtocol> ?p .
            FILTER NOT EXISTS { $this <https://example.org/sro#exhibitsFault> ?f .
                                ?f <https://example.org/sro#confirmedBy> ?act }
            BIND (NOW() AS ?now)
            BIND (IRI(CONCAT(STR($this), "-nff-", STRUUID())) AS ?v) }""" ] .
```

---

## 7. Example ABox + expected inferences

```turtle
@prefix ex: <https://example.org/data#> .

### CASE A: iPhone 13 — cracked, battery 76%, blacklisted IMEI, repair quote > replacement value
ex:iphone13-001 a sro:Device ;
    sro:hasBoard ex:board-001 ; sro:hasPart ex:camera-001 ;
    sro:hasObservation ex:obs-batt-001 ; sro:batteryHealthPct 76 ;
    sro:exhibitsFault ex:f-crack-001 ;
    sro:estimatedRepairCost 4500000 ; sro:replacementValue 3800000 ; sro:quotedBy ex:shopA .
ex:board-001 a sro:Board ; sro:hasIMEI ex:imei-001 ; sro:hasFunctionalStatus sro:functional .
ex:imei-001 a sro:IMEI ; sro:imeiValue "353915107432108" .
ex:camera-001 a sro:CameraModule ; sro:hasFunctionalStatus sro:functional .
ex:f-crack-001 a sro:CrackFault ; sro:involvesPresence ex:crack-001 ;
    sro:manifestsAs sro:crackedDisplay .
ex:crack-001 a sro:Crack .
ex:obs-batt-001 a sro:Observation ; sro:observesProperty sro:batteryHealth ; sro:hasResultValue 76 .
ex:a-legal-001 a sro:EOLAssessment ; sro:assessesDevice ex:iphone13-001 ;
    sro:hasOutcome sro:legalDeath ; sro:issuedBy ex:carrierX ;
    sro:basedOn ex:reg-entry-001 ; sro:assessedAt "2026-11-01T10:00:00Z"^^xsd:dateTime .
ex:carrierX a sro:Carrier .
ex:reg-entry-001 a sro:RegistryRecord ; sro:controlledBy ex:carrierX .
ex:shopA a sro:RepairShop .
ex:diag-001 a sro:DiagnosticTool .
ex:a-clin-001 a sro:EOLAssessment ; sro:assessesDevice ex:iphone13-001 ;
    sro:hasOutcome sro:clinicalDeath ; sro:issuedBy ex:diag-001 ;
    sro:basedOn ex:obs-batt-001 ; sro:assessedAt "2026-11-10T08:00:00Z"^^xsd:dateTime .

### CASE B: Pixel 2 — intermittent reboot; the user reports a fault, the bench denies it
ex:pixel2-002 a sro:Device ; sro:completedProtocol ex:proto-run-001 .
ex:proto-run-001 a sro:CompletedProtocol .
ex:a-user-001 a sro:FaultAssessment ; sro:assessesDevice ex:pixel2-002 ;
    sro:assessedFault ex:f-reboot-001 ; sro:hasPerspective sro:userLifeworld ;
    sro:hasPolarity sro:affirmed ; sro:issuedBy ex:userB ;
    sro:basedOn ex:report-001 ; sro:confidence 0.9 ;
    sro:assessedAt "2026-11-08T19:00:00Z"^^xsd:dateTime .
ex:f-reboot-001 a sro:Fault ; sro:manifestsAs sro:intermittentReboot .
ex:report-001 a sro:SymptomReport .
ex:userB a sro:User .
ex:a-bench-001 a sro:FaultAssessment ; sro:assessesDevice ex:pixel2-002 ;
    sro:assessedFault ex:f-reboot-001 ; sro:hasPerspective sro:benchClinic ;
    sro:hasPolarity sro:denied ; sro:issuedBy ex:techC ;
    sro:basedOn ex:proto-run-001 ; sro:confidence 0.7 ;
    sro:assessedAt "2026-11-10T14:00:00Z"^^xsd:dateTime .
ex:techC a sro:Technician .
```

**Expected inferences (HermiT + SWRL + SHACL):**

| # | Inference | Engine |
|---|---|---|
| 1 | `iphone13-001 a LegallyDeadDevice` | DL (issuer = Carrier ✓) |
| 2 | `iphone13-001 a BatteryWornDevice` | DL (facet 76 < 80) |
| 3 | `iphone13-001 a ClinicallyDegradedDevice, EconomicallyDeadDevice` | DL + R1/R2 |
| 4 | `camera-001 a DonorCandidateComponent` | DL |
| 5 | `board-001` is **not** a donor (IdentityBearing) | DL — consistent, not an error |
| 6 | Economic assessment with IRI + timestamp | CONSTRUCT C1 |
| 7 | `pixel2-002 a DisputedDevice` | DL — two perspectives coexist |
| 8 | `NFFVerdict` for pixel2-002, **without** deleting the user's assessment | SHACL S5 |
| 9 | `iphone13-001 exhibitsSymptom crackedDisplay` | chain `exhibitsFault ∘ manifestsAs` |

---

## 8. Competency questions → SPARQL

```sparql
# CQ1: Which components are donor-eligible, and from which devices?
SELECT ?comp ?dev WHERE {
  ?comp a sro:DonorCandidateComponent ; sro:partOf ?dev . }

# CQ2: Which devices are DISPUTED (NFF candidates)?
SELECT ?d WHERE { ?d a sro:DisputedDevice }

# CQ3: Which repair procedures require authorization from whom? (ontological politics, queryable)
SELECT ?proc ?authority WHERE { ?proc sro:requiresAuthorization ?authority }

# CQ4: Full jurisdictional profile of one device (the life/death matrix)
SELECT ?state ?issuer ?when WHERE {
  ?a sro:assessesDevice ex:iphone13-001 ; sro:hasOutcome ?state ;
     sro:issuedBy ?issuer ; sro:assessedAt ?when . }

# CQ5: Abduction — candidate faults for the no-power symptom, ranked by confidence
SELECT ?f ?conf WHERE {
  ?f sro:manifestsAs sro:noPower .
  ?a sro:assessedFault ?f ; sro:confidence ?conf .
} ORDER BY DESC(?conf)
```

---

## 9. Closing notes

Three decisions make this schema more than a taxonomy: **(a)** disjointness between fault modalities forces mixed cases to be decomposed into causal chains — a reasoner inconsistency becomes a *data-quality signal*, not a disaster; **(b)** issuer restrictions on EOL make authority part of the *logic* rather than application policy — precisely the thesis that "death is a jurisdiction"; **(c)** NFF is modeled as an epistemic verdict that never touches the user's assessment — Mol's multiplicity is preserved down to the triple level.

**Translation & consistency notes** (fixes applied to the original):
1. `basedOn` range extended with `RegistryRecord` — the legal-death ABox cites a registry entry as evidence; the original range would have clashed with the top-level partition and made the ABox inconsistent.
2. Component leaf classes (`Board`, `Display`, `Battery`, `CameraModule`) declared pairwise disjoint — required for inference #4: the negation of `IdentityBearingComponent` is only entailed for the camera once `CameraModule ⊓ Board ⊑ ⊥` and `hasIMEI` has domain `Board`.
3. `RelationallyLockedDevice` and `SuspectedPrivativeFaultDevice` (referenced by SWRL R5/R6) are now explicitly declared as primitive subclasses of `Device`.

Possible next steps, if useful: a Protégé-ready file bundle (TBox / SWRL / SHACL / test ABox split into separate `.ttl` modules), a full PROV-O provenance module for service history (the Theseus/board-swap chain with temporal validity), or a repair-workflow extension (queues, fair pricing, reciprocity — the *moral orders* of Mwesigwa & Jackson) as a separate module.