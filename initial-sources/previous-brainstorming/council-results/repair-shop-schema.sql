-- =============================================================================
-- Unified Smartphone Troubleshooting, Diagnosis & Repair Schema (PostgreSQL 15+)
-- Architectural Seam: Closed-World Operational Write Store (Plane 1)
-- Aligns with: docs/council-results/sro-ontology.ttl (v2.1.0) & docs/council-results/repair-shop-schema.json (v2.1.0)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS custody_pii;
CREATE SCHEMA IF NOT EXISTS sro_ops;

SET search_path TO sro_ops, public;

-- =============================================================================
-- 1. CONTROLLED VOCABULARIES (ENUMS MATCHING SRO INDIVIDUALS)
-- =============================================================================

CREATE TYPE fault_modality_enum AS ENUM ('positive', 'privative', 'relational', 'normative');
CREATE TYPE eol_state_enum AS ENUM (
    'technical_death', 'clinical_death', 'economic_death', 'legal_death',
    'corporate_death', 'social_death', 'ecological_death', 'hibernation'
);
CREATE TYPE perspective_enum AS ENUM ('user_lifeworld', 'bench_clinic');
CREATE TYPE polarity_enum AS ENUM ('affirmed', 'denied', 'inconclusive');
CREATE TYPE evidence_stance_enum AS ENUM ('supports', 'challenges', 'inconclusive');
CREATE TYPE test_outcome_enum AS ENUM ('pass', 'fail', 'unable_to_test', 'not_applicable');
CREATE TYPE functional_status_enum AS ENUM ('functional', 'degraded', 'non_functional');
CREATE TYPE clearance_status_enum AS ENUM ('technically_viable', 'technically_condemned', 'donor_cleared', 'donor_blocked');
CREATE TYPE part_grade_enum AS ENUM ('oem_new', 'oem_pull', 'oem_refurbished', 'aftermarket_high', 'aftermarket_std');
CREATE TYPE rma_status_enum AS ENUM ('none', 'doa_suspected', 'rma_returned', 'rma_credited');
CREATE TYPE probe_polarity_enum AS ENUM ('red_on_ground', 'black_on_ground');
CREATE TYPE diode_classification_enum AS ENUM ('short_to_ground', 'open_loop_ol', 'leakage', 'nominal');
CREATE TYPE severity_enum AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE data_risk_enum AS ENUM ('none', 'low', 'medium', 'high', 'critical');
CREATE TYPE tech_skill_tier_enum AS ENUM ('tier_1_triage', 'tier_2_modular', 'tier_3_microsoldering', 'tier_4_board_data');
CREATE TYPE urgency_level_enum AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'IMMEDIATE');
CREATE TYPE diy_level_enum AS ENUM ('SELF_SERVICE_OK', 'GUIDED_DIY', 'TECHNICIAN_RECOMMENDED', 'TECHNICIAN_REQUIRED', 'MASTER_SPECIALIST_ONLY');
CREATE TYPE cost_band_enum AS ENUM ('LOW', 'MEDIUM', 'MEDIUM_HIGH', 'HIGH_VARIABLE');
CREATE TYPE service_channel_enum AS ENUM ('SELF_SERVICE', 'CS_HELPDESK_GUIDED', 'WALKIN_HARDWARE', 'SPECIALIZED_DISPLAY_REFURB', 'ADVANCED_MICROSOLDERING', 'BOARD_DATA_SPECIALIST');
CREATE TYPE km_tech_level_enum AS ENUM ('L1_BASIC', 'L2_HARDWARE_SWAP', 'L3_MICROSOLDERING', 'L4_MASTER_BOARD_DATA');
CREATE TYPE article_status_enum AS ENUM ('draft', 'published', 'deprecated');
CREATE TYPE fault_topology_rel_enum AS ENUM ('causes_next_state', 'co_occurs_with', 'shares_component_with', 'depends_on_calibrated_assembly', 'accelerates_fatigue_to');
CREATE TYPE hazard_type_enum AS ENUM ('swollen_li_ion', 'active_liquid_ingress', 'primary_rail_dead_short', 'thermal_runaway_risk');
CREATE TYPE lock_state_enum AS ENUM (
    'activation_locked', 'frp_locked', 'knox_efuse_tripped', 'bootloader_unlocked',
    'mi_account_locked', 'edl_auth_locked', 'carrier_locked', 'unlocked'
);
CREATE TYPE release_disposition_enum AS ENUM (
    'repaired_released', 'released_with_disclosed_limitations',
    'returned_unrepaired', 'destructive_data_recovery_only',
    'salvage_donor_intake', 'abandoned_lien_disposal'
);
CREATE TYPE review_decision_enum AS ENUM ('unreviewed', 'approved_for_shop_use', 'conflicting', 'superseded');
CREATE TYPE data_recovery_outcome_enum AS ENUM ('recovered_intact', 'recovered_destructive_hardware', 'unrecoverable', 'not_requested');

-- =============================================================================
-- 2. ISOLATED PII CUSTODY BOUNDARY (NEVER EXPORTED DIRECTLY TO RDF)
-- =============================================================================

CREATE TABLE custody_pii.customer_device_pii (
    pii_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_token         UUID NOT NULL UNIQUE,
    customer_full_name   TEXT,
    customer_phone       TEXT,
    customer_email       TEXT,
    device_passcode_enc  BYTEA,
    cloud_account_hint   TEXT,
    raw_imei_list        JSONB NOT NULL DEFAULT '[]'::JSONB,
    raw_serial_number    TEXT,
    raw_panic_log_text   TEXT,
    ownership_doc_ref    TEXT,
    crypto_shred_key_id  TEXT NOT NULL,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    erased_at            TIMESTAMPTZ
);

-- =============================================================================
-- 3. REFERENCE ONTOLOGY & KNOWLEDGE MANAGEMENT CATALOG (sol61 + gr47 + arg4)
-- =============================================================================

CREATE TABLE ontology_function (
    function_id          TEXT PRIMARY KEY, -- e.g., 'sro:charging'
    label                TEXT NOT NULL,
    description          TEXT NOT NULL
);

CREATE TABLE ontology_symptom (
    symptom_id           TEXT PRIMARY KEY, -- e.g., 'sro:intermittentCharging'
    label                TEXT NOT NULL,
    function_id          TEXT REFERENCES ontology_function(function_id)
);

CREATE TABLE ontology_fault (
    fault_id             TEXT PRIMARY KEY, -- e.g., 'sro:MissingRailFault'
    label                TEXT NOT NULL,
    modality             fault_modality_enum NOT NULL,
    bfo_fddo_mapping_iri TEXT
);

CREATE TABLE ontology_test_definition (
    test_def_id          TEXT PRIMARY KEY,
    label                TEXT NOT NULL,
    diagnostic_layer     SMALLINT NOT NULL CHECK (diagnostic_layer BETWEEN 0 AND 5),
    required_skill_tier  tech_skill_tier_enum NOT NULL,
    applies_power        BOOLEAN NOT NULL DEFAULT FALSE,
    prerequisites_md     TEXT NOT NULL,
    acceptance_criteria  TEXT NOT NULL,
    est_duration_min     INTEGER NOT NULL CHECK (est_duration_min > 0),
    est_labor_cost       NUMERIC(12,2) NOT NULL DEFAULT 0.00
);

CREATE TABLE ontology_repair_procedure (
    procedure_id         TEXT PRIMARY KEY,
    version_tag          TEXT NOT NULL,
    label                TEXT NOT NULL,
    repair_tier          SMALLINT NOT NULL CHECK (repair_tier BETWEEN 1 AND 4), -- 1:Software, 2:NonInvasive, 3:Module, 4:Board
    required_skill_tier  tech_skill_tier_enum NOT NULL,
    requires_calibration BOOLEAN NOT NULL DEFAULT FALSE,
    requires_auth_agent  TEXT, -- e.g., 'sro:Manufacturer', 'sro:Carrier'
    UNIQUE (procedure_id, version_tag)
);

CREATE TABLE knowledge_source_revision (
    source_rev_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publisher            TEXT NOT NULL,
    source_type          TEXT NOT NULL, -- 'oem_manual', 'support_article', 'boardview', 'forum', 'shop_case'
    source_url           TEXT,
    published_or_rev_dt  DATE,
    language_code        TEXT NOT NULL DEFAULT 'en',
    reuse_license_terms  TEXT NOT NULL
);

CREATE TABLE technical_claim (
    claim_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_rev_id        UUID NOT NULL REFERENCES knowledge_source_revision(source_rev_id),
    claim_text           TEXT NOT NULL,
    exact_location_ref   TEXT, -- section or timestamp
    linked_symptom_id    TEXT REFERENCES ontology_symptom(symptom_id),
    linked_fault_id      TEXT REFERENCES ontology_fault(fault_id),
    linked_test_def_id   TEXT REFERENCES ontology_test_definition(test_def_id),
    linked_procedure_id  TEXT REFERENCES ontology_repair_procedure(procedure_id)
);

CREATE TABLE applicability_scope (
    scope_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id             UUID NOT NULL REFERENCES technical_claim(claim_id) ON DELETE CASCADE,
    device_model_pattern TEXT NOT NULL,
    board_revision       TEXT,
    os_api_min           INTEGER,
    os_api_max           INTEGER,
    part_type_note       TEXT,
    known_exclusions     TEXT,
    unknown_app_explicit BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE claim_review_decision (
    review_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id             UUID NOT NULL REFERENCES technical_claim(claim_id) ON DELETE CASCADE,
    reviewer_agent       TEXT NOT NULL,
    review_status        review_decision_enum NOT NULL DEFAULT 'unreviewed',
    reviewed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    review_notes         TEXT
);

-- =============================================================================
-- 4. CORE OPERATIONAL ENTITIES: DEVICE -> TICKET -> VISIT_SNAPSHOT -> ISSUE
-- =============================================================================

CREATE TABLE device_record (
    device_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_token         UUID NOT NULL UNIQUE, -- pseudonymized link to custody_pii
    brand                TEXT NOT NULL,
    model_name           TEXT NOT NULL,
    regional_variant     TEXT,
    board_revision       TEXT,
    soc_architecture     TEXT NOT NULL DEFAULT 'ARM64',
    replacement_value    NUMERIC(12,2) NOT NULL CHECK (replacement_value >= 0),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE repair_ticket (
    ticket_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_code          TEXT NOT NULL UNIQUE,
    device_id            UUID NOT NULL REFERENCES device_record(device_id),
    intake_shop_iri      TEXT NOT NULL,
    intake_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diagnostic_cost_cap  NUMERIC(12,2), -- Expected Value of Information / triage stop threshold
    prior_ticket_id      UUID REFERENCES repair_ticket(ticket_id), -- links warranty returns
    is_closed            BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE visit_snapshot (
    visit_snapshot_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL REFERENCES repair_ticket(ticket_id),
    device_id            UUID NOT NULL REFERENCES device_record(device_id),
    ontology_version     TEXT NOT NULL DEFAULT '2.0.0',
    policy_version       TEXT NOT NULL DEFAULT '2026.11',
    captured_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    snapshot_hash        TEXT NOT NULL,
    os_family            TEXT NOT NULL, -- 'iOS', 'Android'
    os_build             TEXT NOT NULL,
    max_supported_api    INTEGER,
    battery_health_pct   SMALLINT CHECK (battery_health_pct BETWEEN 0 AND 100),
    lock_states          lock_state_enum[] NOT NULL DEFAULT ARRAY['unlocked']::lock_state_enum[],
    credential_present   BOOLEAN NOT NULL DEFAULT TRUE,
    technical_clearance  clearance_status_enum NOT NULL DEFAULT 'technically_viable',
    estimated_cost_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_immutable         BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE mounted_assembly (
    assembly_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    meronymy_level       SMALLINT NOT NULL CHECK (meronymy_level BETWEEN 1 AND 3), -- 1:FRU, 2:BoardIC, 3:Passive
    sro_component_class  TEXT NOT NULL, -- e.g., 'sro:CameraModule', 'sro:SoC', 'sro:CarrierPCB'
    component_token      TEXT NOT NULL,
    quartet_binding_id   TEXT, -- Cryptographic Quartet binding token (SoC+NAND+Baseband+Biometric)
    imei_tokens          JSONB NOT NULL DEFAULT '[]'::JSONB, -- 0..N tokenized IMEIs (Dual-SIM/eSIM safe)
    functional_status    functional_status_enum NOT NULL DEFAULT 'functional',
    donor_clearance      clearance_status_enum NOT NULL DEFAULT 'donor_blocked',
    is_identity_bearing  BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE custody_baseline (
    baseline_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL UNIQUE REFERENCES repair_ticket(ticket_id),
    cosmetic_notes       TEXT NOT NULL,
    frame_bent           BOOLEAN NOT NULL DEFAULT FALSE,
    liquid_indicator_tripped BOOLEAN NOT NULL DEFAULT FALSE,
    sim_card_held        BOOLEAN NOT NULL DEFAULT FALSE,
    case_accessory_held  BOOLEAN NOT NULL DEFAULT FALSE,
    loaner_device_id     TEXT,
    initial_sensor_check JSONB NOT NULL DEFAULT '{}'::JSONB,
    recorded_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE consent_gate (
    consent_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL UNIQUE REFERENCES repair_ticket(ticket_id),
    ownership_verified   BOOLEAN NOT NULL DEFAULT FALSE,
    stolen_check_passed  BOOLEAN NOT NULL DEFAULT FALSE,
    passcode_consent     BOOLEAN NOT NULL DEFAULT FALSE,
    data_backup_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    factory_wipe_waiver  BOOLEAN NOT NULL DEFAULT FALSE,
    destructive_dr_waiver BOOLEAN NOT NULL DEFAULT FALSE, -- chip-off / ISP waiver
    liquid_zero_warranty_waiver BOOLEAN NOT NULL DEFAULT FALSE,
    abandoned_lien_notice_sent BOOLEAN NOT NULL DEFAULT FALSE,
    signed_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE service_issue (
    issue_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL REFERENCES repair_ticket(ticket_id),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    affected_function_id TEXT NOT NULL REFERENCES ontology_function(function_id),
    severity             severity_enum NOT NULL DEFAULT 'medium',
    data_risk            data_risk_enum NOT NULL DEFAULT 'low',
    is_resolved          BOOLEAN NOT NULL DEFAULT FALSE,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE symptom_report (
    report_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id             UUID NOT NULL REFERENCES service_issue(issue_id),
    verbatim_customer_text TEXT NOT NULL, -- Preserved exactly as customer spoke/wrote it (sol61)
    standardized_symptom_id TEXT REFERENCES ontology_symptom(symptom_id),
    onset_trigger_event  TEXT, -- e.g., 'sro:DropEvent', 'sro:WaterIngressEvent'
    frequency_pattern    TEXT, -- 'constant', 'intermittent'
    reported_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 5. SAFETY HAZARDS, DIAGNOSTIC EVIDENCE & STRUCTURED TELEMETRY
-- =============================================================================

CREATE TABLE safety_hazard_observation (
    hazard_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    hazard_type          hazard_type_enum NOT NULL,
    is_active_hold       BOOLEAN NOT NULL DEFAULT TRUE,
    notes                TEXT NOT NULL,
    observed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    mitigated_at         TIMESTAMPTZ
);

CREATE TABLE test_run (
    test_run_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id             UUID NOT NULL REFERENCES service_issue(issue_id),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    test_def_id          TEXT NOT NULL REFERENCES ontology_test_definition(test_def_id),
    performed_by_tech    TEXT NOT NULL,
    outcome              test_outcome_enum NOT NULL,
    block_reason         TEXT,
    test_conditions      TEXT,
    duration_seconds     INTEGER,
    executed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_block_reason_required CHECK (
        (outcome IN ('unable_to_test', 'not_applicable') AND NULLIF(BTRIM(block_reason), '') IS NOT NULL)
        OR (outcome IN ('pass', 'fail'))
    )
);

-- Enforce Layer 0.5 Safety Interlock: forbid power-applying tests while an active hazard hold exists!
CREATE OR REPLACE FUNCTION fn_enforce_safety_hold_before_power_test()
RETURNS TRIGGER AS $$
DECLARE
    v_applies_power BOOLEAN;
    v_active_hazards INTEGER;
BEGIN
    SELECT applies_power INTO v_applies_power
    FROM sro_ops.ontology_test_definition
    WHERE test_def_id = NEW.test_def_id;

    IF v_applies_power THEN
        SELECT COUNT(*) INTO v_active_hazards
        FROM sro_ops.safety_hazard_observation
        WHERE visit_snapshot_id = NEW.visit_snapshot_id
          AND is_active_hold = TRUE
          AND mitigated_at IS NULL;

        IF v_active_hazards > 0 THEN
            RAISE EXCEPTION 'SAFETY INTERLOCK: Cannot execute power-applying test (%) while active hazmat/short hold exists on snapshot (%)',
                NEW.test_def_id, NEW.visit_snapshot_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_block_power_test_on_hazard
BEFORE INSERT ON test_run
FOR EACH ROW EXECUTE FUNCTION fn_enforce_safety_hold_before_power_test();

CREATE TABLE rail_measurement (
    measurement_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    test_run_id          UUID NOT NULL REFERENCES test_run(test_run_id),
    rail_name            TEXT NOT NULL, -- e.g., 'VBUS', 'PP_VDD_MAIN', 'VBAT', 'PP1V8_S2'
    cascade_stage        SMALLINT NOT NULL CHECK (cascade_stage BETWEEN 1 AND 5),
    psu_mode             TEXT NOT NULL, -- 'pre_boot_psu', 'post_power_key_psu', 'usb_pd_ammeter'
    voltage_v            NUMERIC(8,4) NOT NULL,
    current_ma           NUMERIC(10,3) NOT NULL,
    is_absence_finding   BOOLEAN NOT NULL DEFAULT FALSE, -- feeds sro:AbsenceObservation
    recorded_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diode_mode_reading (
    reading_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    test_run_id          UUID NOT NULL REFERENCES test_run(test_run_id),
    connector_pin        TEXT NOT NULL, -- e.g., 'J5700_Pin14'
    net_name             TEXT NOT NULL,
    probe_polarity       probe_polarity_enum NOT NULL DEFAULT 'red_on_ground',
    measured_drop_v      NUMERIC(6,4) NOT NULL,
    reference_min_v      NUMERIC(6,4),
    reference_max_v      NUMERIC(6,4),
    classification       diode_classification_enum NOT NULL,
    recorded_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE panic_log_summary (
    panic_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    test_run_id          UUID NOT NULL REFERENCES test_run(test_run_id),
    panic_string_token   TEXT NOT NULL, -- sanitized signature e.g., 'I2C0_AOP_Missing_Sensor_PRS0'
    suspected_subsystem  TEXT NOT NULL,
    pii_scrubbed         BOOLEAN NOT NULL DEFAULT TRUE CHECK (pii_scrubbed = TRUE),
    recorded_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 6. CANDIDATE FAULTS, EVIDENTIARY LINKS, EOL JURISDICTIONS & QUOTES
-- =============================================================================

CREATE TABLE fault_assessment (
    assessment_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id             UUID NOT NULL REFERENCES service_issue(issue_id),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    fault_id             TEXT NOT NULL REFERENCES ontology_fault(fault_id),
    perspective          perspective_enum NOT NULL,
    polarity             polarity_enum NOT NULL,
    confidence           NUMERIC(4,3) CHECK (confidence BETWEEN 0 AND 1),
    issued_by_agent      TEXT NOT NULL,
    rationale            TEXT NOT NULL,
    is_iatrogenic        BOOLEAN NOT NULL DEFAULT FALSE,
    assessed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diagnostic_evidence_link (
    evidence_link_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id        UUID NOT NULL REFERENCES fault_assessment(assessment_id) ON DELETE CASCADE,
    test_run_id          UUID REFERENCES test_run(test_run_id),
    symptom_report_id    UUID REFERENCES symptom_report(report_id),
    stance               evidence_stance_enum NOT NULL,
    interpretation_note  TEXT NOT NULL
);

CREATE TABLE eol_assessment (
    eol_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    eol_state            eol_state_enum NOT NULL,
    issued_by_agent      TEXT NOT NULL,
    issued_by_role       TEXT NOT NULL, -- 'Carrier', 'Regulator', 'Manufacturer', 'Technician', 'RepairShop', 'Insurer', 'DiagnosticTool', 'AppDeveloper', 'Recycler', 'User'
    evidence_summary     TEXT NOT NULL,
    assessed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_eol_jurisdiction_authority CHECK (
        (eol_state = 'legal_death' AND issued_by_role IN ('Carrier', 'Regulator', 'Manufacturer')) OR
        (eol_state = 'corporate_death' AND issued_by_role = 'Manufacturer') OR
        (eol_state = 'technical_death' AND issued_by_role IN ('Technician', 'RepairShop')) OR
        (eol_state = 'clinical_death' AND issued_by_role IN ('DiagnosticTool', 'Technician')) OR
        (eol_state = 'economic_death' AND issued_by_role IN ('RepairShop', 'Insurer')) OR
        (eol_state = 'social_death' AND issued_by_role = 'AppDeveloper') OR
        (eol_state = 'ecological_death' AND issued_by_role = 'Recycler') OR
        (eol_state = 'hibernation' AND issued_by_role = 'User')
    )
);

CREATE TABLE quote_revision (
    quote_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL REFERENCES repair_ticket(ticket_id),
    version_number       SMALLINT NOT NULL,
    scope_summary        TEXT NOT NULL,
    quoted_amount        NUMERIC(12,2) NOT NULL CHECK (quoted_amount >= 0),
    approval_status      TEXT NOT NULL CHECK (approval_status IN ('pending', 'approved', 'declined', 'superseded')),
    approved_at          TIMESTAMPTZ,
    UNIQUE (ticket_id, version_number)
);

-- =============================================================================
-- 7. PARTS PROVENANCE, OUTSOURCING, REPAIR ACTIONS, CALIBRATION & QC GATES
-- =============================================================================

CREATE TABLE part_lot (
    part_lot_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_sku             TEXT NOT NULL,
    model_compatibility  TEXT NOT NULL,
    part_grade           part_grade_enum NOT NULL,
    supplier_batch_code  TEXT NOT NULL,
    source_donor_snap_id UUID REFERENCES visit_snapshot(visit_snapshot_id),
    rma_status           rma_status_enum NOT NULL DEFAULT 'none',
    requires_calibration BOOLEAN NOT NULL DEFAULT FALSE,
    qty_available        INTEGER NOT NULL DEFAULT 0 CHECK (qty_available >= 0)
);

CREATE TABLE vendor_outsourcing (
    outsource_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL REFERENCES repair_ticket(ticket_id),
    lab_name             TEXT NOT NULL,
    task_scope           TEXT NOT NULL, -- e.g., 'CPU_NAND_Baseband_Swap', 'Laser_BackGlass'
    dispatched_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    returned_at          TIMESTAMPTZ,
    custody_notes        TEXT
);

CREATE TABLE repair_action (
    action_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id             UUID NOT NULL REFERENCES service_issue(issue_id),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    procedure_id         TEXT NOT NULL REFERENCES ontology_repair_procedure(procedure_id),
    quote_id             UUID NOT NULL REFERENCES quote_revision(quote_id),
    part_lot_id          UUID REFERENCES part_lot(part_lot_id),
    performed_by_tech    TEXT NOT NULL,
    requires_calibration BOOLEAN NOT NULL DEFAULT FALSE,
    data_recovery_outcome data_recovery_outcome_enum NOT NULL DEFAULT 'not_requested',
    attributed_single_cause BOOLEAN NOT NULL DEFAULT TRUE, -- FALSE when multiple speculative actions ran together
    performed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE calibration_step (
    calibration_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action_id            UUID NOT NULL REFERENCES repair_action(action_id),
    tool_used            TEXT NOT NULL, -- 'Apple_Repair_Assistant', 'Google_Pixel_Fingerprint_Cal', 'JCID_EEPROM'
    verified_passed      BOOLEAN NOT NULL DEFAULT FALSE,
    failure_detail       TEXT,
    calibrated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE quality_check (
    qc_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id             UUID NOT NULL REFERENCES service_issue(issue_id),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    test_def_id          TEXT NOT NULL REFERENCES ontology_test_definition(test_def_id),
    outcome              test_outcome_enum NOT NULL,
    block_reason         TEXT,
    checked_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    invalidated_at       TIMESTAMPTZ,
    invalidated_by_action UUID REFERENCES repair_action(action_id)
);

-- Enforce Post-Rework QC Invalidation (Council Catch): any new RepairAct invalidates earlier QCs on the same issue!
CREATE OR REPLACE FUNCTION fn_invalidate_prior_qc_on_rework()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE sro_ops.quality_check
    SET invalidated_at = NEW.performed_at,
        invalidated_by_action = NEW.action_id
    WHERE issue_id = NEW.issue_id
      AND invalidated_at IS NULL
      AND checked_at <= NEW.performed_at;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_invalidate_qc_after_repair_action
AFTER INSERT ON repair_action
FOR EACH ROW EXECUTE FUNCTION fn_invalidate_prior_qc_on_rework();

CREATE TABLE release_disposition (
    disposition_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL REFERENCES repair_ticket(ticket_id),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    disposition          release_disposition_enum NOT NULL,
    disclosed_limitations TEXT,
    customer_notified    BOOLEAN NOT NULL DEFAULT FALSE,
    released_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce Release Readiness Gate (sol61 Rule 4 + Council Calibration Gate)
CREATE OR REPLACE FUNCTION fn_enforce_release_readiness_gate()
RETURNS TRIGGER AS $$
DECLARE
    v_failed_or_missing_qc INTEGER;
    v_uncalibrated_actions INTEGER;
BEGIN
    IF NEW.disposition = 'repaired_released' THEN
        SELECT COUNT(*) INTO v_failed_or_missing_qc
        FROM sro_ops.quality_check
        WHERE visit_snapshot_id = NEW.visit_snapshot_id
          AND invalidated_at IS NULL
          AND outcome IN ('fail', 'unable_to_test');

        IF v_failed_or_missing_qc > 0 THEN
            RAISE EXCEPTION 'RELEASE GATE BLOCKED: Active failed or unable-to-test Quality Checks remain on snapshot (%)', NEW.visit_snapshot_id;
        END IF;

        SELECT COUNT(*) INTO v_uncalibrated_actions
        FROM sro_ops.repair_action ra
        LEFT JOIN sro_ops.calibration_step cs ON cs.action_id = ra.action_id AND cs.verified_passed = TRUE
        WHERE ra.visit_snapshot_id = NEW.visit_snapshot_id
          AND ra.requires_calibration = TRUE
          AND cs.calibration_id IS NULL;

        IF v_uncalibrated_actions > 0 THEN
            RAISE EXCEPTION 'RELEASE GATE BLOCKED: Required calibration step unverified on snapshot (%)', NEW.visit_snapshot_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_release_readiness_gate
BEFORE INSERT OR UPDATE ON release_disposition
FOR EACH ROW EXECUTE FUNCTION fn_enforce_release_readiness_gate();

-- =============================================================================
-- 8. ATTRIBUTION-GATED BAYESIAN PRIORS & CASE REFERENCES
-- =============================================================================

CREATE TABLE case_reference (
    case_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id            UUID NOT NULL REFERENCES repair_ticket(ticket_id),
    visit_snapshot_id    UUID NOT NULL REFERENCES visit_snapshot(visit_snapshot_id),
    confirmed_fault_id   TEXT REFERENCES ontology_fault(fault_id),
    is_clean_attribution BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE only if single-cause verified & non-DOA
    exclusion_reason     TEXT, -- 'unattributed_multi_action', 'declined_quote', 'rma_doa', 'nff_unresolved'
    source_claim_id      UUID REFERENCES technical_claim(claim_id),
    feedback_review_id   UUID REFERENCES claim_review_decision(review_id),
    archived_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE bayesian_probe_prior (
    prior_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_model_pattern TEXT NOT NULL,
    symptom_id           TEXT NOT NULL REFERENCES ontology_symptom(symptom_id),
    test_def_id          TEXT NOT NULL REFERENCES ontology_test_definition(test_def_id),
    fault_id             TEXT NOT NULL REFERENCES ontology_fault(fault_id),
    prior_prob           NUMERIC(6,5) NOT NULL CHECK (prior_prob BETWEEN 0 AND 1),
    sensitivity          NUMERIC(6,5) NOT NULL CHECK (sensitivity BETWEEN 0 AND 1),
    specificity          NUMERIC(6,5) NOT NULL CHECK (specificity BETWEEN 0 AND 1),
    clean_sample_count   INTEGER NOT NULL DEFAULT 0,
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (device_model_pattern, symptom_id, test_def_id, fault_id)
);

-- =============================================================================
-- 9. ANALYTICAL VIEWS (MIRRORING SPARQL COMPETENCY QUERIES CQ1-CQ6)
-- =============================================================================

CREATE OR REPLACE VIEW vw_donor_candidate_components AS
SELECT
    ma.assembly_id,
    ma.sro_component_class,
    ma.component_token,
    vs.visit_snapshot_id,
    dr.model_name
FROM sro_ops.mounted_assembly ma
JOIN sro_ops.visit_snapshot vs ON vs.visit_snapshot_id = ma.visit_snapshot_id
JOIN sro_ops.device_record dr ON dr.device_id = vs.device_id
JOIN sro_ops.eol_assessment eol ON eol.visit_snapshot_id = vs.visit_snapshot_id AND eol.eol_state = 'legal_death'
WHERE ma.is_identity_bearing = FALSE
  AND ma.functional_status = 'functional'
  AND ma.donor_clearance = 'donor_cleared';

CREATE OR REPLACE VIEW vw_disputed_nff_issues AS
SELECT
    si.issue_id,
    si.ticket_id,
    fa_user.fault_id,
    fa_user.confidence AS user_confidence,
    fa_bench.confidence AS bench_confidence
FROM sro_ops.service_issue si
JOIN sro_ops.fault_assessment fa_user
  ON fa_user.issue_id = si.issue_id AND fa_user.perspective = 'user_lifeworld' AND fa_user.polarity = 'affirmed'
JOIN sro_ops.fault_assessment fa_bench
  ON fa_bench.issue_id = si.issue_id AND fa_bench.perspective = 'bench_clinic' AND fa_bench.polarity = 'denied';

CREATE OR REPLACE VIEW vw_refurbish_candidates AS
SELECT
    vs.visit_snapshot_id,
    dr.model_name,
    vs.estimated_cost_total,
    dr.replacement_value
FROM sro_ops.visit_snapshot vs
JOIN sro_ops.device_record dr ON dr.device_id = vs.device_id
JOIN sro_ops.eol_assessment eol ON eol.visit_snapshot_id = vs.visit_snapshot_id AND eol.eol_state = 'economic_death'
WHERE vs.technical_clearance = 'technically_viable';

CREATE OR REPLACE VIEW vw_clean_bayesian_training_cases AS
SELECT
    cr.case_id,
    dr.model_name,
    sr.standardized_symptom_id,
    cr.confirmed_fault_id,
    tr.test_def_id,
    tr.outcome
FROM sro_ops.case_reference cr
JOIN sro_ops.visit_snapshot vs ON vs.visit_snapshot_id = cr.visit_snapshot_id
JOIN sro_ops.device_record dr ON dr.device_id = vs.device_id
JOIN sro_ops.service_issue si ON si.visit_snapshot_id = vs.visit_snapshot_id
JOIN sro_ops.symptom_report sr ON sr.issue_id = si.issue_id
JOIN sro_ops.test_run tr ON tr.issue_id = si.issue_id
WHERE cr.is_clean_attribution = TRUE
  AND tr.outcome IN ('pass', 'fail');

-- =============================================================================
-- 10. SRO v2.1.0 BASE CATALOG SEEDS (FIXING EMPTY FOREIGN-KEY REFERENCES)
-- =============================================================================

-- 10.1 Seed ontology_function
INSERT INTO ontology_function (function_id, label, description) VALUES
    ('sro:telephony', 'Cellular Telephony & Emergency Voice', 'GSM/LTE/5G cellular registration and voice path.'),
    ('sro:touchInput', 'Touch Input Acquisition', 'Capacitive touchscreen coordinate scanning and reporting.'),
    ('sro:charging', 'Power Charging & USB-PD Negotiation', 'External USB/Qi power negotiation and cell replenishment.'),
    ('sro:usbDataTransfer', 'USB Data & OTG Transfer', 'MTP/ADB host enumeration and differential data transfer.'),
    ('sro:dataAccess', 'Encrypted User Data Access', 'FBE / APFS / UFS persistent user partition read/write access.'),
    ('sro:displayOutput', 'display Output', 'SRO operational function for Display & Touch subsystem.'),
    ('sro:powerRegulation', 'power Regulation', 'SRO operational function for Battery & Power subsystem.'),
    ('sro:coreLogicAndPower', 'core Logic And Power', 'SRO operational function for Battery & Power subsystem.'),
    ('sro:osBootAndSecurity', 'os Boot And Security', 'SRO operational function for Mainboard & ICs subsystem.'),
    ('sro:wirelessLAN', 'wireless L A N', 'SRO operational function for Connectivity & Signal subsystem.'),
    ('sro:bluetoothLink', 'bluetooth Link', 'SRO operational function for Connectivity & Signal subsystem.'),
    ('sro:locationSensing', 'location Sensing', 'SRO operational function for Connectivity & Signal subsystem.'),
    ('sro:nfcTransaction', 'nfc Transaction', 'SRO operational function for Connectivity & Signal subsystem.'),
    ('sro:cameraImaging', 'camera Imaging', 'SRO operational function for Camera subsystem.'),
    ('sro:audioPlaybackCapture', 'audio Playback Capture', 'SRO operational function for Audio subsystem.'),
    ('sro:motionProximitySensing', 'motion Proximity Sensing', 'SRO operational function for Sensors subsystem.'),
    ('sro:mechanicalActuation', 'mechanical Actuation', 'SRO operational function for Buttons & Mechanics subsystem.'),
    ('sro:biometricAuthentication', 'biometric Authentication', 'SRO operational function for Biometrics subsystem.'),
    ('sro:thermalManagement', 'thermal Management', 'SRO operational function for Thermal & Performance subsystem.')
ON CONFLICT (function_id) DO NOTHING;

-- 10.2 Seed ontology_symptom
INSERT INTO ontology_symptom (symptom_id, label, function_id) VALUES
    ('sro:noPower', 'Complete No Power Response', 'sro:powerRegulation'),
    ('sro:intermittentReboot', 'Intermittent / Cyclic Reboot (Bootloop)', 'sro:coreLogicAndPower'),
    ('sro:crackedDisplay', 'Cracked Display Glass / Panel', 'sro:displayOutput'),
    ('sro:slowPerformance', 'Sluggish UI / Lag Performance', 'sro:osBootAndSecurity'),
    ('sro:intermittentCharging', 'Intermittent Charging Connection', 'sro:charging'),
    ('sro:noDisplayOutput', 'no Display Output', 'sro:displayOutput'),
    ('sro:unresponsiveOrGhostTouch', 'unresponsive Or Ghost Touch', 'sro:touchInput'),
    ('sro:dimBacklightOnly', 'dim Backlight Only', 'sro:displayOutput'),
    ('sro:displayFlicker', 'display Flicker', 'sro:displayOutput'),
    ('sro:oledBurnIn', 'oled Burn In', 'sro:displayOutput'),
    ('sro:rapidBatteryDrain', 'rapid Battery Drain', 'sro:powerRegulation'),
    ('sro:swollenEnclosureOrBattery', 'swollen Enclosure Or Battery', 'sro:powerRegulation'),
    ('sro:inaccurateBatteryPercent', 'inaccurate Battery Percent', 'sro:powerRegulation'),
    ('sro:slowCharging', 'slow Charging', 'sro:charging'),
    ('sro:noCharging', 'no Charging', 'sro:charging'),
    ('sro:chargingOverheat', 'charging Overheat', 'sro:charging'),
    ('sro:noWirelessCharging', 'no Wireless Charging', 'sro:charging'),
    ('sro:noUsbDataTransfer', 'no Usb Data Transfer', 'sro:usbDataTransfer'),
    ('sro:shortedPowerRail', 'shorted Power Rail', 'sro:coreLogicAndPower'),
    ('sro:openBoardLine', 'open Board Line', 'sro:coreLogicAndPower'),
    ('sro:stuckBootLogo', 'stuck Boot Logo', 'sro:osBootAndSecurity'),
    ('sro:multiFunctionFailurePostDrop', 'multi Function Failure Post Drop', 'sro:coreLogicAndPower'),
    ('sro:noCellularSignal', 'no Cellular Signal', 'sro:telephony'),
    ('sro:weakCellularSignal', 'weak Cellular Signal', 'sro:telephony'),
    ('sro:nullImei', 'null Imei', 'sro:telephony'),
    ('sro:wifiGreyedOut', 'wifi Greyed Out', 'sro:wirelessLAN'),
    ('sro:bluetoothFailure', 'bluetooth Failure', 'sro:bluetoothLink'),
    ('sro:gpsNoLock', 'gps No Lock', 'sro:locationSensing'),
    ('sro:nfcReadFailure', 'nfc Read Failure', 'sro:nfcTransaction'),
    ('sro:cameraBlackScreen', 'camera Black Screen', 'sro:cameraImaging'),
    ('sro:cameraNoFocus', 'camera No Focus', 'sro:cameraImaging'),
    ('sro:cameraSensorSpots', 'camera Sensor Spots', 'sro:cameraImaging'),
    ('sro:frontCameraFailure', 'front Camera Failure', 'sro:cameraImaging'),
    ('sro:cameraFogging', 'camera Fogging', 'sro:cameraImaging'),
    ('sro:speakerSilentOrDistorted', 'speaker Silent Or Distorted', 'sro:audioPlaybackCapture'),
    ('sro:earpieceSilent', 'earpiece Silent', 'sro:audioPlaybackCapture'),
    ('sro:micNotCapturing', 'mic Not Capturing', 'sro:audioPlaybackCapture'),
    ('sro:totalAudioFailure', 'total Audio Failure', 'sro:audioPlaybackCapture'),
    ('sro:headsetDetectError', 'headset Detect Error', 'sro:audioPlaybackCapture'),
    ('sro:proximityFailure', 'proximity Failure', 'sro:motionProximitySensing'),
    ('sro:imuRotationFailure', 'imu Rotation Failure', 'sro:motionProximitySensing'),
    ('sro:compassInaccurate', 'compass Inaccurate', 'sro:motionProximitySensing'),
    ('sro:alsFailure', 'als Failure', 'sro:motionProximitySensing'),
    ('sro:stuckMechanicalButton', 'stuck Mechanical Button', 'sro:mechanicalActuation'),
    ('sro:noVibration', 'no Vibration', 'sro:mechanicalActuation'),
    ('sro:simSlotNotDetected', 'sim Slot Not Detected', 'sro:telephony'),
    ('sro:bentChassis', 'bent Chassis', 'sro:mechanicalActuation'),
    ('sro:crackedBackCover', 'cracked Back Cover', 'sro:mechanicalActuation'),
    ('sro:softwareBootloop', 'software Bootloop', 'sro:osBootAndSecurity'),
    ('sro:accountLockHold', 'account Lock Hold', 'sro:osBootAndSecurity'),
    ('sro:appForceClose', 'app Force Close', 'sro:osBootAndSecurity'),
    ('sro:malwarePopups', 'malware Popups', 'sro:osBootAndSecurity'),
    ('sro:otaUpdateFailed', 'ota Update Failed', 'sro:osBootAndSecurity'),
    ('sro:liquidExposureActive', 'liquid Exposure Active', 'sro:coreLogicAndPower'),
    ('sro:progressiveSubsytemLoss', 'progressive Subsytem Loss', 'sro:coreLogicAndPower'),
    ('sro:storageReadWriteFailure', 'storage Read Write Failure', 'sro:dataAccess'),
    ('sro:storageExhausted', 'storage Exhausted', 'sro:dataAccess'),
    ('sro:dataInaccessibleDeadDevice', 'data Inaccessible Dead Device', 'sro:dataAccess'),
    ('sro:randomMemoryReboots', 'random Memory Reboots', 'sro:coreLogicAndPower'),
    ('sro:fingerprintFailure', 'fingerprint Failure', 'sro:biometricAuthentication'),
    ('sro:inDisplayFingerprintFailure', 'in Display Fingerprint Failure', 'sro:biometricAuthentication'),
    ('sro:faceUnlockFailure', 'face Unlock Failure', 'sro:biometricAuthentication'),
    ('sro:abnormalOverheat', 'abnormal Overheat', 'sro:thermalManagement'),
    ('sro:thermalThrottling', 'thermal Throttling', 'sro:thermalManagement'),
    ('sro:thermalShutdownReboot', 'thermal Shutdown Reboot', 'sro:thermalManagement')
ON CONFLICT (symptom_id) DO NOTHING;

-- 10.3 Seed ontology_fault
INSERT INTO ontology_fault (fault_id, label, modality, bfo_fddo_mapping_iri) VALUES
    ('sro:MissingRailFault', 'Missing Power Rail Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:ColdJointFault', 'Cold / Fractured BGA Solder Joint Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:OpenCircuitFault', 'Open Circuit / Severed Trace Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:PadCrateringFault', 'Ripped Pad / Cratering PCB Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:ShortToGroundFault', 'Power Rail Short-to-Ground Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:SolderBridgeFault', 'Unintended Solder Bridge Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:CrackFault', 'Physical Glass / Housing / Substrate Crack Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:CorrosionFault', 'Electrolytic Liquid Corrosion Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:SwollenCellFault', 'Swollen Li-Ion Battery Hazard Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:ActivationLockFault', 'OEM Cloud Activation Lock Fault', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:FRPFault', 'Google Factory Reset Protection (FRP) Lock Fault', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:KnoxEfuseFault', 'Tripped Hardware Security eFuse (Knox 0x1)', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:PairingMismatchFault', 'Cryptographic Part Pairing Mismatch Fault', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:BlacklistFault', 'Carrier / Regulatory IMEI Blacklist Fault', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:CarrierLockFault', 'SIM / Carrier Network Lock Fault', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:IncompatibilityFault', 'Non-Compatible Replacement Assembly Fault', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:BatteryWearFault', 'Degraded Li-Ion Battery Capacity (SoH < 80%)', 'normative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:ThrottlingFault', 'Thermal Protection Throttling Fault', 'normative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:LagFault', 'System Performance / Storage Saturation Lag', 'normative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:CorruptedBitFault', 'Bit-Level / NVRAM Data Corruption Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:DisplayPanelFault', 'Display Panel Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:TouchDigitizerFault', 'Touch Digitizer Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:BacklightFault', 'Backlight Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:USBPDControllerFault', 'U S B P D Controller Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:ChargingPortFault', 'Charging Port Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:StorageWearFault', 'Storage Wear Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:FirmwareCorruptionFault', 'Firmware Corruption Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:BasebandFault', 'Baseband Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:IMEICorruptionFault', 'I M E I Corruption Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:WifiBluetoothComboFault', 'Wifi Bluetooth Combo Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:GNSSFault', 'G N S S Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:NFCFault', 'N F C Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:CameraModuleFault', 'Camera Module Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:AudioPathFault', 'Audio Path Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:SensorFault', 'Sensor Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:MechanicalButtonFault', 'Mechanical Button Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:MalwareFault', 'Malware Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:RAMFault', 'R A M Fault', 'privative', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:BiometricCalibrationFault', 'Biometric Calibration Fault', 'relational', 'http://purl.obolibrary.org/obo/FDDO_Fault'),
    ('sro:ThermalInterfaceFault', 'Thermal Interface Fault', 'positive', 'http://purl.obolibrary.org/obo/FDDO_Fault')
ON CONFLICT (fault_id) DO NOTHING;

-- 10.4 Seed Baseline ontology_test_definition (Layer 0.5 Safety Checks First)
INSERT INTO ontology_test_definition (test_def_id, label, diagnostic_layer, required_skill_tier, applies_power, prerequisites_md, acceptance_criteria, est_duration_min, est_labor_cost) VALUES
    ('TEST_L05_LIQUID', 'Layer 0.5 Liquid Ingress & Red LDI Visual Screening', 0, 'tier_1_triage', FALSE, 'External & SIM-tray LDI inspection; DO NOT plug charger if red or damp.', 'Dry internal housing & intact white LDI stickers prior to power test.', 5, 0.00),
    ('TEST_L05_SWELLING', 'Layer 0.5 Swollen Li-Ion Pouch & Thermal Hazard Check', 0, 'tier_1_triage', FALSE, 'Inspect screen/back cover lift, heat, or electrolyte odor; NO heat gun or puncture.', 'Flat enclosure & ambient temperature prior to power application.', 5, 0.00),
    ('TEST_L1_CHARGING', 'Layer 1 Supervised USB-PD Negotiation & Ammeter Draw Check', 1, 'tier_1_triage', TRUE, 'Requires TEST_L05_LIQUID and TEST_L05_SWELLING passed first.', 'Stable 5V/9V/12V negotiation matching OEM spec without thermal spike.', 15, 0.00),
    ('TEST_L1_DISPLAY', 'Layer 1 Display Output, Backlight & Digitizer Matrix Check', 1, 'tier_1_triage', TRUE, 'Safe battery/power state verified.', 'Uniform brightness, zero lines/ghost touch across touch grid.', 10, 0.00),
    ('TEST_L2_DIODE_MODE', 'Layer 2 Connector FPC Diode-Mode Impedance Baseline Check', 2, 'tier_2_modular', FALSE, 'Battery physically disconnected prior to red-on-ground diode probing.', 'Nominal 0.30V-0.75V drop matching reference pinout; zero OL or dead short.', 20, 15.00),
    ('TEST_L3_THERMAL_CAM', 'Layer 3 Current-Limited Bench PSU + Thermal Camera Hot-Spot Scan', 3, 'tier_3_microsoldering', TRUE, 'Measure rail impedance first; cap voltage <= rated rail nominal with strict amp limit.', 'No anomalous SMD/IC hot spot above baseline steady state.', 30, 35.00),
    ('TEST_L4_UFS_SMART', 'Layer 4 eMMC/UFS Health Counters & FBE Key Prerequisites Audit', 4, 'tier_4_board_data', FALSE, 'Confirm SoC FBE key preservation priority before desoldering NAND.', 'Storage health within OEM block endurance; key-bound SoC functional.', 45, 50.00)
ON CONFLICT (test_def_id) DO NOTHING;

-- 10.5 Seed Baseline ontology_repair_procedure
INSERT INTO ontology_repair_procedure (procedure_id, version_tag, label, repair_tier, required_skill_tier, requires_calibration, requires_auth_agent) VALUES
    ('PROC_SW_FLASH', '2.1.0', 'Official Signed Firmware Stock Flash & OS Hygiene', 1, 'tier_1_triage', FALSE, NULL),
    ('PROC_FRP_OFFICIAL_RECOVERY', '2.1.0', 'Ownership-Verified Official Account Recovery / Unlock', 1, 'tier_1_triage', FALSE, 'sro:Manufacturer'),
    ('PROC_SAFE_BATT_SWAP', '2.1.0', 'Non-Thermal IPA/Spudger Swollen Cell Removal & B3 Disposal', 2, 'tier_2_modular', TRUE, NULL),
    ('PROC_DISPLAY_SWAP', '2.1.0', 'Modular Display Assembly Replacement & Calibration Check', 2, 'tier_2_modular', TRUE, 'sro:Manufacturer'),
    ('PROC_OCA_REFURB', '2.1.0', 'Specialized Front Glass OCA Lamination & Autoclave Cure', 3, 'tier_3_microsoldering', FALSE, NULL),
    ('PROC_MICROSOLDER_REWORK', '2.1.0', 'Microscope Board-Level SMD / Connector / IC Rework', 3, 'tier_3_microsoldering', FALSE, NULL),
    ('PROC_IMEI_ORIG_RESTORE', '2.1.0', 'Original Factory EFS/QCN IMEI Restoration (No Spoofing)', 3, 'tier_3_microsoldering', FALSE, 'sro:Manufacturer'),
    ('PROC_BGA_CPU_UFS', '2.1.0', 'Master BGA SoC/PMIC/RAM/UFS Reball & Pad Reconstruction', 4, 'tier_4_board_data', TRUE, NULL),
    ('PROC_FBE_DONOR_RECOVERY', '2.1.0', 'Minimal Rail Repair or Dual SoC+NAND Donor Data Recovery', 4, 'tier_4_board_data', FALSE, NULL)
ON CONFLICT (procedure_id) DO NOTHING;

-- 10.6 Seed knowledge_source_revision (Mandatory reuse_license_terms NOT NULL)
INSERT INTO knowledge_source_revision (source_rev_id, publisher, source_type, source_url, published_or_rev_dt, language_code, reuse_license_terms) VALUES
    ('11111111-1111-4111-8111-202611150001'::UUID, 'SRO Knowledge Management & Service Engineering Council', 'shop_case', 'https://example.org/sro/v2.1.0/kb-master', '2026-11-15', 'en-id', 'Internal After-Sales Shop Operations & CC-BY-4.0 Ontology Core (SRO v2.1.0)')
ON CONFLICT (source_rev_id) DO NOTHING;

-- =============================================================================
-- 11. UNIFIED KNOWLEDGE MANAGEMENT TABLES (km_*) + SINGLE-SOURCE PROJECTION
-- =============================================================================

CREATE TABLE IF NOT EXISTS km_fault_category (
    category_code        TEXT PRIMARY KEY,
    sort_order           SMALLINT NOT NULL,
    name_en              TEXT NOT NULL,
    name_id              TEXT NOT NULL,
    desc_en              TEXT NOT NULL,
    desc_id              TEXT NOT NULL,
    accent_color         TEXT NOT NULL,
    primary_function_id  TEXT NOT NULL REFERENCES ontology_function(function_id)
);
CREATE TABLE IF NOT EXISTS km_triage_step (
    step_id              TEXT PRIMARY KEY,
    step_order           SMALLINT NOT NULL UNIQUE,
    diagnostic_layer     TEXT NOT NULL,
    is_safety_hold       BOOLEAN NOT NULL DEFAULT FALSE,
    gated_by_steps       TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    question_en          TEXT NOT NULL,
    question_id          TEXT NOT NULL,
    yes_action_en        TEXT NOT NULL,
    yes_action_id        TEXT NOT NULL,
    route_target         TEXT NOT NULL,
    recommended_channel  service_channel_enum NOT NULL,
    note_en              TEXT NOT NULL,
    note_id              TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS km_knowledge_article (
    kb_code                        TEXT PRIMARY KEY,
    short_code                     TEXT NOT NULL UNIQUE,
    category_code                  TEXT NOT NULL REFERENCES km_fault_category(category_code),
    primary_fault_id               TEXT NOT NULL REFERENCES ontology_fault(fault_id),
    sro_fault_ids                  TEXT[] NOT NULL,
    fault_modality                 fault_modality_enum NOT NULL,
    function_id                    TEXT NOT NULL REFERENCES ontology_function(function_id),
    symptom_id                     TEXT NOT NULL REFERENCES ontology_symptom(symptom_id),
    os_family_scope                TEXT NOT NULL,
    title_en                       TEXT NOT NULL,
    title_id                       TEXT NOT NULL,
    symptom_en                     TEXT NOT NULL,
    symptom_id_text                TEXT NOT NULL,
    causes_en                      JSONB NOT NULL,
    causes_id                      JSONB NOT NULL,
    solutions_en                   JSONB NOT NULL,
    solutions_id                   JSONB NOT NULL,
    components_en                  JSONB NOT NULL,
    components_id                  JSONB NOT NULL,
    tools_en                       JSONB NOT NULL,
    tools_id                       JSONB NOT NULL,
    severity                       severity_enum NOT NULL,
    data_risk                      data_risk_enum NOT NULL,
    urgency                        urgency_level_enum NOT NULL,
    diy_level                      diy_level_enum NOT NULL,
    cost_band                      cost_band_enum NOT NULL,
    service_channel                service_channel_enum NOT NULL,
    km_tech_level                  km_tech_level_enum NOT NULL,
    required_skill_tier            tech_skill_tier_enum NOT NULL,
    repair_tier                    SMALLINT NOT NULL CHECK (repair_tier BETWEEN 1 AND 4),
    difficulty_1_to_5              SMALLINT NOT NULL CHECK (difficulty_1_to_5 BETWEEN 1 AND 5),
    estimated_time_label           TEXT NOT NULL,
    est_duration_min               INTEGER NOT NULL CHECK (est_duration_min > 0),
    article_status                 article_status_enum NOT NULL DEFAULT 'published',
    safety_hold_required           BOOLEAN NOT NULL DEFAULT FALSE,
    heat_gun_prohibited            BOOLEAN NOT NULL DEFAULT FALSE,
    b3_hazmat_required             BOOLEAN NOT NULL DEFAULT FALSE,
    voltage_injection_capped       BOOLEAN NOT NULL DEFAULT FALSE,
    ownership_verification_req     BOOLEAN NOT NULL DEFAULT FALSE,
    original_imei_only             BOOLEAN NOT NULL DEFAULT FALSE,
    requires_soc_key_binding       BOOLEAN NOT NULL DEFAULT FALSE,
    last_reviewed_date             DATE NOT NULL,
    next_review_date               DATE NOT NULL CHECK (next_review_date >= last_reviewed_date),
    CONSTRAINT chk_c0202_swollen_safety CHECK (kb_code <> 'KB-C02-02' OR (heat_gun_prohibited = TRUE AND b3_hazmat_required = TRUE AND safety_hold_required = TRUE AND urgency = 'IMMEDIATE')),
    CONSTRAINT chk_c0402_capped_inject CHECK (kb_code <> 'KB-C04-02' OR voltage_injection_capped = TRUE),
    CONSTRAINT chk_c0502b_orig_imei CHECK (kb_code <> 'KB-C05-02b' OR original_imei_only = TRUE),
    CONSTRAINT chk_c1002_frp_owner CHECK (kb_code <> 'KB-C10-02' OR ownership_verification_req = TRUE)
);
CREATE TABLE IF NOT EXISTS km_topology_edge (
    edge_id              TEXT PRIMARY KEY,
    from_kb_code         TEXT NOT NULL REFERENCES km_knowledge_article(kb_code),
    to_kb_code           TEXT NOT NULL REFERENCES km_knowledge_article(kb_code),
    rel_type             fault_topology_rel_enum NOT NULL,
    sro_property         TEXT NOT NULL,
    acyclic_safe         BOOLEAN NOT NULL DEFAULT TRUE,
    causal_dir_fixed     BOOLEAN NOT NULL DEFAULT FALSE,
    desc_en              TEXT NOT NULL,
    desc_id              TEXT NOT NULL,
    CHECK (from_kb_code <> to_kb_code)
);
CREATE TABLE IF NOT EXISTS km_glossary_term (
    term_id              TEXT PRIMARY KEY,
    term_en              TEXT NOT NULL,
    term_id_label        TEXT NOT NULL,
    def_en               TEXT NOT NULL,
    def_id               TEXT NOT NULL,
    synonyms_id          TEXT[] NOT NULL,
    mapped_sro_iri       TEXT NOT NULL,
    term_kind            TEXT NOT NULL
);

-- Extend transactional service_issue with KM classification & legal/hazmat runtime audit flags
ALTER TABLE service_issue
    ADD COLUMN IF NOT EXISTS kb_code TEXT REFERENCES km_knowledge_article(kb_code),
    ADD COLUMN IF NOT EXISTS urgency urgency_level_enum,
    ADD COLUMN IF NOT EXISTS service_channel service_channel_enum,
    ADD COLUMN IF NOT EXISTS required_km_level km_tech_level_enum,
    ADD COLUMN IF NOT EXISTS b3_hazmat_disposal_logged BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS original_imei_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- 11.1 Seed km_fault_category (14 Categories)
INSERT INTO km_fault_category (category_code, sort_order, name_en, name_id, desc_en, desc_id, accent_color, primary_function_id) VALUES
    ('C01', 1, 'Display & Touch', 'Layar & Sentuh', 'Display panel, digitizer touch layer, front glass, backlight, flicker, and OLED burn-in.', 'Display, panel sentuh, kaca, backlight, flicker.', '#2563eb', 'sro:displayOutput'),
    ('C02', 2, 'Battery & Power', 'Baterai & Daya', 'Li-ion battery cell, BMS/fuel gauge, rapid drain, swelling hazard, sudden shutdown, no power.', 'Sel baterai, BMS, boros, kembung, shutdown.', '#ea580c', 'sro:powerRegulation'),
    ('C03', 3, 'Charging & Connectors', 'Pengisian & Konektor', 'USB port, charging IC, charging flex sub-board, wireless coil, USB data path.', 'Port USB, IC charging, kabel fleksibel charging, wireless.', '#16a34a', 'sro:charging'),
    ('C04', 4, 'Mainboard & ICs', 'Mainboard & IC', 'PCB logic board, SoC/CPU, PMIC, copper traces/pads, rail short circuit, hard bootloop.', 'PCB, CPU/SoC, PMIC, jalur, short, mati total.', '#dc2626', 'sro:coreLogicAndPower'),
    ('C05', 5, 'Connectivity & Signal', 'Konektivitas & Sinyal', 'Cellular RF/baseband, Wi-Fi/BT combo IC, GNSS/GPS, NFC coil, dual-SIM/eSIM IMEI.', 'Seluler, WiFi, Bluetooth, GPS, NFC, IMEI.', '#9333ea', 'sro:telephony'),
    ('C06', 6, 'Camera', 'Kamera', 'Rear and front camera modules, VCM autofocus, OIS stabilization, sensor defects, lens condensation.', 'Kamera belakang/depan, fokus, OIS, blur, hitam.', '#0891b2', 'sro:cameraImaging'),
    ('C07', 7, 'Audio', 'Audio', 'Loudspeaker, earpiece receiver, MEMS microphones, audio codec/amplifier IC, 3.5mm/DAC jack.', 'Speaker, earpiece, mikrofon, IC audio, jack.', '#db2777', 'sro:audioPlaybackCapture'),
    ('C08', 8, 'Sensors', 'Sensor', 'Proximity sensor, accelerometer/gyroscope, magnetometer compass, ambient light sensor.', 'Proximity, accelerometer, gyro, kompas, cahaya, sensor.', '#65a30d', 'sro:motionProximitySensing'),
    ('C09', 9, 'Buttons & Mechanics', 'Tombol & Mekanik', 'Power/volume flex switches, haptic vibration motor, SIM/SD tray, bent mid-frame, rear glass.', 'Power/volume, getar, slot SIM/SD, frame, tombol.', '#ca8a04', 'sro:mechanicalActuation'),
    ('C10', 10, 'Software & Firmware', 'Software & Firmware', 'Operating system, software bootloop, FRP/screen lock, performance lag, malware, OTA update failure.', 'OS, bootloop, FRP, virus, update gagal, lag software.', '#4f46e5', 'sro:osBootAndSecurity'),
    ('C11', 11, 'Liquid & Corrosion', 'Cairan & Korosi', 'Active liquid ingress (powered on or dead), progressive oxide corrosion, electrolytic shorts.', 'Kemasukan air, korosi, oksidasi, short akibat cairan.', '#0d9488', 'sro:coreLogicAndPower'),
    ('C12', 12, 'Storage & Memory', 'Penyimpanan & Memori', 'eMMC/UFS storage degradation, storage exhaustion, chip-off/FBE data recovery, PoP RAM faults.', 'eMMC/UFS, RAM, korup storage, full, swap chip.', '#7c3aed', 'sro:dataAccess'),
    ('C13', 13, 'Biometrics', 'Biometrik', 'Capacitive fingerprint flex, under-display optical/ultrasonic fingerprint, Face ID / face unlock.', 'Sidik jari (kapasitif/optik/ultrasonik), Face unlock.', '#0284c7', 'sro:biometricAuthentication'),
    ('C14', 14, 'Thermal & Performance', 'Termal & Performa', 'Idle/load overheating, thermal interface degradation, heavy throttling, thermal-triggered shutdown.', 'Overheat, throttling, lemot, restart panas, thermal paste.', '#e11d48', 'sro:thermalManagement')
ON CONFLICT (category_code) DO UPDATE SET name_en = EXCLUDED.name_en, name_id = EXCLUDED.name_id, desc_en = EXCLUDED.desc_en, desc_id = EXCLUDED.desc_id;

-- 11.2 Seed km_triage_step (8 Safety-Patched Steps — Layer 0.5 Strictly First)
INSERT INTO km_triage_step (step_id, step_order, diagnostic_layer, is_safety_hold, gated_by_steps, question_en, question_id, yes_action_en, yes_action_id, route_target, recommended_channel, note_en, note_id) VALUES
    ('T01', 1, '0.5', true, '{}'::TEXT[], 'Was the device recently exposed to water/liquid, or has any Liquid Damage Indicator (LDI) turned red?', 'Baru saja terkena air/cairan, atau indikator air (LDI) merah?', 'MANDATORY LAYER 0.5 HOLD: Power off NOW, disconnect battery, do NOT charge or power on.', 'Matikan SEKARANG, jangan dicas, jangan dinyalakan. [HOLD WAJIB LAYER 0.5]', 'C11 (Liquid & Corrosion)', 'BOARD_DATA_SPECIALIST', 'Rapid ultrasonic/IPA teardown (<24h) maximizes board survival; corrosion destroys rails silently days later.', 'Penanganan cepat (<24 jam) menaikkan peluang selamat. Korosi bisa muncul beberapa hari kemudian.'),
    ('T02', 2, '0.5', true, '{}'::TEXT[], 'Is the Li-ion battery swollen, lifting the screen/back cover, overheating, or emitting acrid odor?', 'Baterai menggembung / panas berlebih / casing terangkat? / tercium bau elektrolit?', 'MANDATORY LAYER 0.5 HOLD: Halt use immediately, block charging & heat guns, isolate for B3 hazmat disposal.', 'Hentikan pemakaian (risiko keselamatan). [HOLD WAJIB LAYER 0.5 — DILARANG HEAT GUN / CAS]', 'C02-02 (Swollen Battery) / C14 (Thermal)', 'WALKIN_HARDWARE', 'Never puncture, crush, or heat-gun a swollen pouch. Use IPA + non-metallic spudger only; route spent cell to B3 hazmat bin.', 'Jangan ditusuk/ditekan/dipanasi heat gun. Gunakan hanya IPA & spudger plastik; buang ke limbah B3. Urgensi: Segera.'),
    ('T03', 3, '1', false, ARRAY['T01_CLEAR', 'T02_CLEAR']::TEXT[], 'ONLY if T01 & T02 are CLEAR: Is the device completely dead with zero display/haptic response?', 'Hanya jika lolos T01 & T02 (aman cairan/kembung): Apakah perangkat sama sekali tidak menyala / tidak ada respons?', 'Only after Layer 0.5 clear: monitor 15-min test with certified OEM charger & amp-meter (abort immediately if hot). Still dead?', 'Setelah yakin bebas cairan/kembung: tes 15 menit dengan charger original terpantau USB amp-meter. Tetap mati?', 'C04 (Mainboard) / C02-05 (No Power)', 'BOARD_DATA_SPECIALIST', 'NEVER apply charge if liquid or cell swelling is suspected. Check critical FBE data recovery priority before destructive board rework.', 'JANGAN dicas bila dicurigai kena air atau baterai kembung. Backup tidak mungkin saat mati — periksa kebutuhan data recovery (Prasyarat FBE SoC).'),
    ('T04', 4, '1', false, '{}'::TEXT[], 'Is the issue in the display or touch panel (cracked glass, blank, lines, flicker, ghost touch)?', 'Masalah di layar (retak, blank, garis, sentuh error)?', 'Separate outer cover glass crack vs. panel image/digitizer failure.', 'Identifikasi: kaca saja retak vs tampilan/sentuh rusak.', 'C01 (Display & Touch)', 'WALKIN_HARDWARE', 'Experiencing ghost touch? Test unplugged from third-party chargers and remove thick glass protectors first.', 'Ghost touch? Coba lepas charger non-asli & tempered glass tebal dulu.'),
    ('T05', 5, '1', false, '{}'::TEXT[], 'Is the device failing to charge or charging unusually slowly?', 'Tidak bisa / lambat mengisi daya?', 'Test certified original charger/cable and inspect USB-C cavity for compacted lint.', 'Tes charger+kabel asli & bersihkan port dari debu.', 'C03 (Charging & Connectors)', 'CS_HELPDESK_GUIDED', 'Many complaints resolve with genuine PD cables or non-conductive port lint cleaning.', 'Banyak kasus selesai dengan ganti charger/kabel atau bersihkan port.'),
    ('T06', 6, '1', false, '{}'::TEXT[], 'Are there cellular signal, Wi-Fi, Bluetooth, GPS, NFC, or Null IMEI problems?', 'Masalah sinyal/jaringan/WiFi/Bluetooth/IMEI?', 'Verify Airplane Mode, known-good SIM tray seating, and *#06# IMEI readout.', 'Cek mode pesawat, kartu SIM, dan setelan jaringan.', 'C05 (Connectivity & Signal)', 'CS_HELPDESK_GUIDED', 'Null IMEI + No Service points to Baseband/RF; IMEI restoration is strictly limited to verified factory original IMEI.', 'IMEI null & no service mengarah ke board/baseband. Pemulihan IMEI wajib legal (hanya IMEI asli perangkat).'),
    ('T07', 7, '1', false, '{}'::TEXT[], 'Is the phone sluggish, crashing apps, stuck in update bootloop, or locked at FRP / Activation / screen PIN?', 'Perangkat lambat, error aplikasi, bootloop setelah update/root, atau lupa kunci/akun?', 'Verify free flash (>20%), test Safe Mode / clean OTA flash, or gate account unlock on ownership proof.', 'Coba bersihkan storage/cache, update, atau flash stock.', 'C10 (Software) / C12 (Storage)', 'CS_HELPDESK_GUIDED', 'Always back up before resets. FRP/Activation/PIN unlocks require mandatory legal proof of ownership & clean IMEI check.', 'Backup sebelum reset/flash. Kasus FRP/kunci akun WAJIB verifikasi kepemilikan (KTP + bukti beli sah) sebelum penanganan.'),
    ('T08', 8, '1', false, '{}'::TEXT[], 'Are camera, audio, proximity/IMU sensors, buttons, haptics, or biometrics malfunctioning?', 'Masalah kamera, audio, sensor, tombol, atau getar?', 'Isolate exact modular transducer vs board IC symptom.', 'Tentukan komponen spesifik (lihat kategori terkait).', 'C06 / C07 / C08 / C09 / C13', 'WALKIN_HARDWARE', 'Most are L2 modular swaps, noting OEM calibration pairing requirements for biometrics & OLED displays.', 'Sebagian besar adalah penggantian modul (L2). Perhatikan kompatibilitas kalibrasi part (biometrik/kamera/layar).')
ON CONFLICT (step_id) DO UPDATE SET step_order = EXCLUDED.step_order, diagnostic_layer = EXCLUDED.diagnostic_layer, is_safety_hold = EXCLUDED.is_safety_hold;

-- 11.3 Seed km_knowledge_article (68 Bilingual Hazard-Patched Articles)
INSERT INTO km_knowledge_article (
    kb_code, short_code, category_code, primary_fault_id, sro_fault_ids, fault_modality,
    function_id, symptom_id, os_family_scope, title_en, title_id, symptom_en, symptom_id_text,
    causes_en, causes_id, solutions_en, solutions_id, components_en, components_id, tools_en, tools_id,
    severity, data_risk, urgency, diy_level, cost_band, service_channel, km_tech_level, required_skill_tier,
    repair_tier, difficulty_1_to_5, estimated_time_label, est_duration_min, article_status,
    safety_hold_required, heat_gun_prohibited, b3_hazmat_required, voltage_injection_capped,
    ownership_verification_req, original_imei_only, requires_soc_key_binding, last_reviewed_date, next_review_date
) VALUES
    (
        'KB-C01-01', 'C01-01', 'C01', 'sro:CrackFault', ARRAY['sro:CrackFault', 'sro:DisplayPanelFault']::TEXT[], 'positive',
        'sro:displayOutput', 'sro:crackedDisplay', 'Cross-Platform', 'Cracked outer front glass, display & touch normal', 'Kaca retak/pecah, LCD & touch normal', 'Front cover glass is cracked/shattered while OLED/LCD image output and touch response work normally.', 'Kaca depan retak namun tampilan & sentuh masih berfungsi penuh.',
        '["Impact drop","Pocket/bag flex pressure","Missing tempered glass or bumper case"]'::jsonb, '["Jatuh/terbentur","Tekanan di kantong/tas","Tanpa tempered glass/case"]'::jsonb, '["Replace outer glass via OCA separator/laminator/autoclave refurbishing when panel value is high","Alternatively swap full display assembly if refurb cost approaches module cost","Install tempered glass protector post-repair"]'::jsonb, '["Ganti kaca (glass only) via mesin OCA/refurbish bila panel mahal","Atau ganti 1 set assembly bila biaya refurbish ~ harga LCD","Pasang tempered glass setelahnya"]'::jsonb, '["Front cover glass","OCA optically clear adhesive film","Polarizer film (if delaminated)"]'::jsonb, '["Kaca depan (front glass)","Lem OCA","Polarizer (bila perlu)"]'::jsonb, '["OCA/LCD separator","Vacuum laminator + autoclave bubble remover","UV/OCA adhesive","Controlled heat plate","Vacuum pump"]'::jsonb, '["Separator OCA/LCD","Laminator + autoclave/bubble remover","UV/OCA glue","Heat plate","Vacuum"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'SPECIALIZED_DISPLAY_REFURB', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '45-90 mnt (refurbish)', 60, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C01-02', 'C01-02', 'C01', 'sro:DisplayPanelFault', ARRAY['sro:DisplayPanelFault', 'sro:CrackFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:displayOutput', 'sro:noDisplayOutput', 'Cross-Platform', 'LCD/OLED lines, blank display, ink bleed, or black spot', 'LCD bergaris / blank / bayangan (display rusak)', 'Vertical/horizontal colored lines, partial or full blank screen, dead pixels, or OLED ink-bleed spreading.', 'Tampilan bergaris vertikal/horizontal, sebagian blank, putih, atau ada noda tinta.',
        '["Impact pressure on panel substrate","Loose or oxidized display FPC connector","OLED organic layer oxidation/bleed","Torn display flex cable"]'::jsonb, '["Benturan/tekanan pada panel","Konektor LCD longgar","Panel OLED burn/bleed","Fleksibel panel sobek"]'::jsonb, '["Reseat and clean display FPC connector and verify diode-mode readings","Replace full LCD/OLED display assembly (with OEM pairing calibration where required)","Inspect display PMIC / MIPI filter lines on board if new known-good panel stays blank"]'::jsonb, '["Reseat konektor display","Ganti 1 set LCD/OLED assembly","Cek IC display di board bila panel baru tetap rusak"]'::jsonb, '["LCD/OLED display assembly","Frame adhesive seal"]'::jsonb, '["LCD/OLED assembly","Adhesive frame"]'::jsonb, '["Precision screwdriver","Heat plate / hot air station","Plastic pick/spudger","Suction/vacuum opener","Clamping jig"]'::jsonb, '["Obeng presisi","Heat gun/plate","Pick/spudger","Vacuum","Jig"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_RECOMMENDED', 'MEDIUM_HIGH', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C01-03', 'C01-03', 'C01', 'sro:TouchDigitizerFault', ARRAY['sro:TouchDigitizerFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:touchInput', 'sro:unresponsiveOrGhostTouch', 'Cross-Platform', 'Touchscreen unresponsive or ghost touch', 'Touchscreen tidak respons / ghost touch', 'Touch input drops out, misses taps, jumps erratically, or registers phantom touches without finger contact.', 'Sentuhan tidak terbaca, loncat sendiri, atau garis sentuh hantu.',
        '["Damaged capacitive digitizer layer","Unshielded aftermarket charger EMI noise","Contaminated/loose touch FPC connector","Touch controller IC fault","Warped frame pressing against panel"]'::jsonb, '["Digitizer rusak","Charger KW menimbulkan noise","Konektor kotor/longgar","IC touch (touch controller) bermasalah","Tekanan frame bengkok"]'::jsonb, '["Test off-charger with certified original charger to eliminate EMI noise","Clean and reseat display/touch FPC connector; remove thick glass protector","Replace display assembly (digitizer integrated on OLED)","Rework/replace touch controller IC or restore open touch SPI/I2C lines"]'::jsonb, '["Tes pakai charger original","Bersihkan & reseat konektor","Ganti panel (digitizer menyatu pada OLED)","Rework/ganti IC touch bila board-level"]'::jsonb, '["Display/digitizer assembly","Touch controller IC","FPC connector"]'::jsonb, '["Panel/digitizer","IC touch","Konektor FPC"]'::jsonb, '["Precision screwdriver","Heat plate","Hot air rework station (board)","Stereo microscope"]'::jsonb, '["Obeng presisi","Heat plate","Hot air (board)","Mikroskop (board)"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_RECOMMENDED', 'MEDIUM_HIGH', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C01-04', 'C01-04', 'C01', 'sro:BacklightFault', ARRAY['sro:BacklightFault', 'sro:MissingRailFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:displayOutput', 'sro:dimBacklightOnly', 'Cross-Platform', 'Dead backlight (dim image visible under flashlight)', 'Backlight mati (LCD gelap tapi ada tampilan samar)', 'Screen appears black but faint UI graphics are visible under an external flashlight (non-OLED LCD architecture).', 'Layar gelap, tampilan terlihat samar bila disenter; LCD non-OLED.',
        '["Blown LED backlight string in LCD","Failed backlight boost driver circuit (Schottky diode, inductor coil, or IC)","Open anode/cathode backlight rail from drop or liquid corrosion"]'::jsonb, '["Lampu backlight LED putus","Filter/boost backlight (coil/dioda) rusak","Jalur backlight putus akibat cairan/benturan"]'::jsonb, '["Measure backlight anode/cathode voltage & diode-mode drop at FPC connector","Replace shorted/open backlight diode, boost coil, capacitor, or driver IC","Replace LCD module if internal LED strip is open"]'::jsonb, '["Ukur tegangan backlight di board","Ganti dioda/coil/IC backlight","Bila parah ganti LCD"]'::jsonb, '["Backlight boost filter (diode/coil/driver IC)","LCD module"]'::jsonb, '["Backlight filter (dioda/coil/IC)","LCD"]'::jsonb, '["Stereo microscope","Hot air station","DC bench power supply","Digital multimeter (Diode Mode)","Schematics / boardview"]'::jsonb, '["Mikroskop","Hot air","DC power supply","Multimeter","Skematik/boardview"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_REQUIRED', 'MEDIUM_HIGH', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '45-90 mnt', 60, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C01-05', 'C01-05', 'C01', 'sro:DisplayPanelFault', ARRAY['sro:DisplayPanelFault', 'sro:LagFault']::TEXT[], 'normative',
        'sro:displayOutput', 'sro:displayFlicker', 'Cross-Platform', 'Screen flickering or unstable auto-brightness', 'Layar berkedip / flicker / brightness tidak stabil', 'Display flickers (especially at low brightness PWM) or auto-brightness shifts erratically.', 'Layar berkedip terutama brightness rendah, atau auto-brightness liar.',
        '["Display driver / OS firmware bug","Miscalibrated or obstructed ambient light sensor","Aging OLED/LCD panel","Unstable ELVDD/ELVSS display power rail"]'::jsonb, '["Bug software/driver display","Sensor cahaya error","Panel mulai degradasi","Tegangan display tidak stabil"]'::jsonb, '["Update/flash stock firmware and disable adaptive brightness to isolate SW vs HW","Calibrate or replace ambient light / proximity flex sensor","Replace display panel or stabilize display power rail if hardware fault"]'::jsonb, '["Update/flash firmware, matikan adaptive brightness","Kalibrasi/ganti sensor cahaya","Ganti panel bila hardware"]'::jsonb, '["Display panel (if HW)","Ambient light sensor"]'::jsonb, '["Panel (bila hardware)","Sensor cahaya"]'::jsonb, '["Firmware flashing tool","Precision screwdriver"]'::jsonb, '["Tool flashing","Obeng presisi"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'GUIDED_DIY', 'MEDIUM_HIGH', 'CS_HELPDESK_GUIDED', 'L1_BASIC', 'tier_1_triage',
        1, 2, '20-60 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C01-06', 'C01-06', 'C01', 'sro:DisplayPanelFault', ARRAY['sro:DisplayPanelFault']::TEXT[], 'normative',
        'sro:displayOutput', 'sro:oledBurnIn', 'Cross-Platform', 'OLED burn-in / permanent image retention', 'OLED burn-in / image retention', 'Permanent ghosted UI icons, keyboard outlines, or status bar burned into an OLED screen.', 'Bayangan tetap (status bar/navbar) menempel permanen pada OLED.',
        '["Cumulative uneven organic emitter wear from high brightness static UI","Extended screen timeout"]'::jsonb, '["Tampilan statis lama + kecerahan tinggi","Usia panel OLED (umumnya 3+ tahun)"]'::jsonb, '["Explain burn-in is permanent physical emitter decay (cannot be software-repaired)","Replace OLED panel assembly if cosmetic/functional threshold warrants","Advise dark mode, lower peak brightness, and shorter auto-lock timeout"]'::jsonb, '["Tidak bisa diperbaiki — hanya disamarkan sementara","Ganti panel OLED","Saran preventif: auto-dim, dark mode"]'::jsonb, '["OLED display assembly"]'::jsonb, '["OLED assembly"]'::jsonb, '["Precision screwdriver","Heat plate","Suction/vacuum opener"]'::jsonb, '["Obeng presisi","Heat plate","Vacuum"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM_HIGH', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C02-01', 'C02-01', 'C02', 'sro:BatteryWearFault', ARRAY['sro:BatteryWearFault']::TEXT[], 'normative',
        'sro:powerRegulation', 'sro:rapidBatteryDrain', 'Cross-Platform', 'Rapid battery drain / low State of Health (SoH)', 'Baterai boros / drain cepat', 'Battery discharges substantially faster than normal under typical load; SoH capacity degraded.', 'Baterai habis jauh lebih cepat dari normal, SoH menurun.',
        '["High charge cycle count / lithium aging","Runaway background apps or cellular search drain","Idle PMIC/rail quiescent leakage"]'::jsonb, '["Siklus baterai tinggi (>500-800)","App boros/wakelock","Sinyal lemah memaksa radio kerja keras","Kalibrasi BMS melenceng"]'::jsonb, '["Measure battery SoH capacity, cycle count, and idle current draw","Audit wakelock/background apps and OS battery telemetry","Replace aged battery cell (< 80% SoH) with new genuine/high-grade cell"]'::jsonb, '["Cek SoH (kapasitas) & siklus","Bersihkan app boros, cek battery usage","Ganti baterai bila SoH < 80%"]'::jsonb, '["Li-ion battery cell","BMS protection board"]'::jsonb, '["Baterai"]'::jsonb, '["Precision screwdriver","Isopropyl alcohol (IPA 99%) / safe heat plate","Plastic prying pick","Battery tester / USB power meter"]'::jsonb, '["Obeng presisi","Heat gun","Plastik pengungkit","Alat ukur baterai"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-40 mnt', 35, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C02-02', 'C02-02', 'C02', 'sro:SwollenCellFault', ARRAY['sro:SwollenCellFault']::TEXT[], 'positive',
        'sro:powerRegulation', 'sro:swollenEnclosureOrBattery', 'Cross-Platform', 'Swollen Li-ion battery (SAFETY HAZMAT HOLD)', 'Baterai kembung (swelling)', 'Battery pouch is swollen/gassing, lifting the screen or rear cover; acute thermal/puncture fire hazard.', 'Baterai menggembung, layar/back cover terangkat, ada risiko bocor.',
        '["Electrolyte decomposition from deep over-discharge or heat exposure","Defective charging IC overvoltage","End-of-life cell degradation"]'::jsonb, '["Overcharge kronis / charger buruk","Umur & panas berlebih","Sel rusak / gas buildup"]'::jsonb, '["MANDATORY LAYER 0.5 HOLD: Halt device use and block ALL charging/heat guns immediately","Remove swollen cell using ONLY IPA/adhesive solvent & non-metallic plastic spudger (NEVER apply heat gun or metal tools)","Install OEM-spec battery and dispose of swollen cell strictly via B3 hazmat containment bin","Test USB-PD / charging IC termination voltage if swelling recurred prematurely"]'::jsonb, '["HOLD WAJIB LAYER 0.5: Hentikan pemakaian seketika, dilarang cas atau panaskan dengan heat gun","Lepas sel kembung hanya dengan IPA/pelepas lem & spudger plastik non-logam (JANGAN tertusuk/tertekan)","Pasang baterai original baru & buang sel kembung ke wadah limbah B3 khusus Li-ion","Periksa tegangan potong IC charging bila baterai cepat kembung berulang"]'::jsonb, '["Swollen Li-ion battery cell","BMS protection module","Adhesive strips"]'::jsonb, '["Baterai","Adhesive baterai"]'::jsonb, '["Precision screwdriver","Isopropyl alcohol (IPA 99%) / adhesive remover","Non-metallic plastic spudger (DO NOT use heat gun!)","Heat-resistant ESD gloves & insulated mat","Hazmat B3 Li-ion containment bin"]'::jsonb, '["Obeng presisi","Isopropil alkohol (IPA 99%) / pelepas lem khusus","Spudger plastik non-logam (DILARANG pakai heat gun!)","Sarung tangan tahan panas & alas anti-statis","Wadah isolasi / pembuangan limbah B3 sel Li-ion"]'::jsonb,
        'high', 'low', 'IMMEDIATE', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-40 mnt', 40, 'published',
        true, true, true, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C02-03', 'C02-03', 'C02', 'sro:BatteryWearFault', ARRAY['sro:BatteryWearFault', 'sro:MissingRailFault']::TEXT[], 'normative',
        'sro:powerRegulation', 'sro:intermittentReboot', 'Cross-Platform', 'Unexpected shutdown or reboot under load at 20-40%', 'HP mati mendadak / restart saat baterai belum habis', 'Device shuts off abruptly at 20-40% indicator or restarts during high-current spikes (camera flash/gaming).', 'HP mati pada 20-40% atau restart saat beban (kamera/game).',
        '["High internal resistance in degraded battery causing voltage sag","Oxidized or loose battery FPC connector","PMIC peak-current delivery instability"]'::jsonb, '["Sel baterai drop voltase di bawah beban","BMS/fuel gauge rusak","Konektor baterai longgar","PMIC bermasalah"]'::jsonb, '["Test voltage drop under peak load on DC supply or battery analyzer; replace high-resistance battery","Clean and reseat battery FPC connector pins","Diagnose main VBAT / PMIC buck rails if symptom persists on fresh battery"]'::jsonb, '["Ganti baterai (paling umum)","Reseat/ganti konektor baterai","Cek PMIC bila baterai baru tetap"]'::jsonb, '["Battery cell","Battery FPC connector","PMIC"]'::jsonb, '["Baterai","Konektor baterai","PMIC (board)"]'::jsonb, '["Precision screwdriver","IPA / controlled preheater","DC bench power supply (diagnostics)"]'::jsonb, '["Obeng presisi","Heat gun","DC power supply (diagnosa)"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_RECOMMENDED', 'HIGH_VARIABLE', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C02-04', 'C02-04', 'C02', 'sro:BatteryWearFault', ARRAY['sro:BatteryWearFault']::TEXT[], 'normative',
        'sro:powerRegulation', 'sro:inaccurateBatteryPercent', 'Cross-Platform', 'Inaccurate or jumping battery percentage readout', 'Persentase baterai loncat / tidak akurat', 'State-of-charge percentage jumps suddenly (e.g., 50% to 20%) or remains stuck despite charging/discharging.', 'Persentase loncat (mis. 50%→20%), atau stuck di angka tertentu.',
        '["Out-of-sync fuel gauge / BMS coulomb counter","Software power telemetry cache drift","Aged Li-ion cell approaching end of life"]'::jsonb, '["Fuel gauge perlu kalibrasi","Sel menua","Firmware baterai korup"]'::jsonb, '["Perform full supervised 0%-100% calibration cycle with certified charger","Clear OS battery stats or update firmware","Replace cell if SoH is degraded below 80%"]'::jsonb, '["Kalibrasi baterai (charge-discharge penuh)","Reset statistik baterai","Ganti baterai bila sel tua"]'::jsonb, '["Fuel gauge / BMS","Battery cell"]'::jsonb, '["Baterai (bila perlu)"]'::jsonb, '["Certified USB charger","OS software calibration / telemetry app"]'::jsonb, '["Charger","Tool software"]'::jsonb,
        'low', 'low', 'LOW', 'SELF_SERVICE_OK', 'LOW', 'SELF_SERVICE', 'L1_BASIC', 'tier_1_triage',
        1, 1, '20-40 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C02-05', 'C02-05', 'C02', 'sro:MissingRailFault', ARRAY['sro:MissingRailFault', 'sro:ShortToGroundFault', 'sro:ColdJointFault']::TEXT[], 'privative',
        'sro:coreLogicAndPower', 'sro:noPower', 'Cross-Platform', 'Completely dead / no power response', 'HP mati total tidak ada respons (no power)', 'Device will not power on, shows zero LED/haptic/display signs, and fails USB PC enumeration (verify Layer 0.5 clear first).', 'Tidak menyala, tidak ada lampu/getar, tidak terdeteksi PC.',
        '["Short circuit on PP_VDD_MAIN / VBAT primary power rail","Failed PMIC or missing boot power sequence rail","Deeply discharged/dead battery cell","Corrupted bootloader / SoC fault"]'::jsonb, '["Baterai 0/short","PMIC mati","Short di board","Jalur power putus akibat cairan/jatuh"]'::jsonb, '["Verify Layer 0.5 safety clearance (no active liquid/swollen battery); connect DC bench PSU with current limit to inspect boot amp draw","Locate shorted component via thermal camera or IPA evaporation; verify diode-mode rails","Rework/replace shorted SMD capacitor, PMIC, or missing LDO/buck stage","Replace battery first if board boots normally on DC bench PSU"]'::jsonb, '["Tes dengan DC power supply (lihat ampere)","Cari short (alkohol/thermal cam)","Rework/ganti PMIC atau IC short","Ganti baterai bila hanya baterai mati"]'::jsonb, '["PMIC","Primary power rail (PP_VDD_MAIN)","SMD filter capacitors","Battery"]'::jsonb, '["PMIC","IC short","Baterai","Kapasitor/resistor"]'::jsonb, '["DC bench power supply (current-limited)","Stereo microscope","Hot air rework station","Thermal imaging camera","Schematics / boardview"]'::jsonb, '["DC power supply","Mikroskop","Hot air","Thermal camera","Skematik/boardview"]'::jsonb,
        'critical', 'low', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '1-4 jam', 120, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C02-06', 'C02-06', 'C02', 'sro:USBPDControllerFault', ARRAY['sro:USBPDControllerFault', 'sro:ChargingPortFault']::TEXT[], 'privative',
        'sro:charging', 'sro:slowCharging', 'Cross-Platform', 'Fast charging inactive (slow trickle charging only)', 'Fast charging tidak aktif (charging lambat)', 'Device charges only at baseline 5V slow rate despite certified PD/QC fast charger and cable.', 'Hanya mengisi pelan walau pakai charger fast charging asli.',
        '["Damaged USB-C CC/D+/D- negotiation pins or debris","Non-compliant cable or failing USB-PD controller IC","Degraded charging flex or thermal throttling software cap"]'::jsonb, '["Kabel/charger tidak mendukung protokol","Port kotor/aus (resistensi)","IC charging/negotiation rusak","Firmware membatasi (suhu/SoH)"]'::jsonb, '["Verify with known-good PD/QC cable + inline USB wattage meter","Clean or replace USB Type-C port / sub-board flex","Check CC1/CC2 & D+/D- diode readings; replace USB-PD / charging IC if faulty","Update OS/charging firmware"]'::jsonb, '["Tes charger & kabel original","Bersihkan/ganti port USB","Cek/ganti IC charging","Update firmware"]'::jsonb, '["USB charging port","USB-PD / fast-charging IC","Battery thermistor path"]'::jsonb, '["Port USB","IC charging","Kabel fleksibel charging"]'::jsonb, '["Precision screwdriver","Hot air station","USB Type-C wattage/protocol tester","Microscope"]'::jsonb, '["Obeng","Hot air","USB tester (ukur watt)","Mikroskop"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-90 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C03-01', 'C03-01', 'C03', 'sro:ChargingPortFault', ARRAY['sro:ChargingPortFault', 'sro:USBPDControllerFault', 'sro:MissingRailFault']::TEXT[], 'privative',
        'sro:charging', 'sro:noCharging', 'Cross-Platform', 'No charging response at all', 'Tidak mengisi sama sekali (no charging)', 'Connecting charger produces zero charging icon, current draw, or battery percentage increase.', 'Dicolok charger tidak ada indikator pengisian sama sekali.',
        '["Pocket lint/debris blocking USB-C plug seating","Oxidized or bent USB port / torn main-to-sub flex","Blown OVP / USB-PD / charging IC or open VBUS trace","Disconnected battery FPC"]'::jsonb, '["Port USB rusak/kotor/aus","Kabel fleksibel charging putus","IC charging mati","Baterai/konektor baterai bermasalah","Pin port korosi"]'::jsonb, '["Inspect and safely clear debris from USB receptacle with non-conductive tool","Measure VBUS (5V) path across sub-board flex; replace charging port/sub-board","Test OVP bypass & replace faulty USB-PD / charging IC","Restore open VBUS jumper trace if pad damaged"]'::jsonb, '["Bersihkan port (debu/serat)","Ganti port/fleksibel charging","Rework/ganti IC charging","Cek jalur VBUS di board"]'::jsonb, '["USB port / sub-board flex","OVP & Charging IC","VBUS trace"]'::jsonb, '["Port USB/Type-C","Fleksibel charging","IC charging (charger IC)"]'::jsonb, '["Precision screwdriver","Hot air station","Microscope","DC power supply & USB ammeter","Multimeter (Diode Mode)"]'::jsonb, '["Obeng","Hot air","Mikroskop","DC power supply","Multimeter"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-90 mnt', 50, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C03-02', 'C03-02', 'C03', 'sro:ChargingPortFault', ARRAY['sro:ChargingPortFault', 'sro:ColdJointFault']::TEXT[], 'privative',
        'sro:charging', 'sro:intermittentCharging', 'Cross-Platform', 'Loose USB port / intermittent angle-dependent charging', 'Port USB goyang / harus ditahan agar mengisi', 'Charging/data only connects when cable is pushed at a specific angle; plug feels wobbly.', 'Kabel longgar, harus dipegang sudut tertentu agar mengisi/transfer.',
        '["Packed lint preventing full latch","Cracked solder joints on board-mounted USB-C receptacle","Worn mechanical tongue inside Type-C port"]'::jsonb, '["Pin port aus/bengkok","Solder kaki port retak","Kotoran menumpuk di port"]'::jsonb, '["Extract compacted pocket lint cleanly","Desolder worn USB-C receptacle and solder new OEM-grade port under microscope","Or swap sub-board charging flex if modular"]'::jsonb, '["Bersihkan port","Reflow/ganti port USB","Pada model port di board: solder ulang/ganti konektor"]'::jsonb, '["USB Type-C receptacle","Sub-board flex"]'::jsonb, '["Port USB/Type-C"]'::jsonb, '["Hot air rework station","Fine-tip soldering iron","Microscope","Non-conductive cleaner brush"]'::jsonb, '["Hot air","Soldering iron","Mikroskop","Sikat/cleaner"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C03-03', 'C03-03', 'C03', 'sro:ChargingPortFault', ARRAY['sro:ChargingPortFault', 'sro:ShortToGroundFault', 'sro:USBPDControllerFault']::TEXT[], 'positive',
        'sro:charging', 'sro:chargingOverheat', 'Cross-Platform', 'Excessive overheating around port/battery while charging', 'HP panas berlebih saat mengisi', 'Lower port housing or battery area becomes dangerously hot during charging and may thermal-halt charging.', 'Area charging/baterai sangat panas saat di-charge, kadang berhenti mengisi.',
        '["High-resistance shorted pins inside USB-C port (moisture/debris)","Defective OVP/charging IC or leaky filter capacitor on VBUS","Faulty aftermarket adapter or swollen battery"]'::jsonb, '["IC charging bocor/short ringan","Baterai menua/rusak","Port korosi resistif","Charger tidak sesuai"]'::jsonb, '["Stop charging immediately if hot/odorous; verify genuine adapter & inspect USB pins under microscope","Image thermal hot-spot via thermal camera","Replace shorted USB receptacle, leaky charging IC, or degraded battery"]'::jsonb, '["Tes charger original","Ganti baterai","Cek/ganti IC charging","Bersihkan/ganti port"]'::jsonb, '["Charging IC","USB-C receptacle","Battery"]'::jsonb, '["IC charging","Baterai","Port USB"]'::jsonb, '["Thermal camera","Hot air station","Current-limited DC power supply","Microscope"]'::jsonb, '["Thermal camera","Hot air","DC power supply","Mikroskop"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 3, '45-90 mnt', 50, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C03-04', 'C03-04', 'C03', 'sro:OpenCircuitFault', ARRAY['sro:OpenCircuitFault', 'sro:ChargingPortFault']::TEXT[], 'privative',
        'sro:charging', 'sro:noWirelessCharging', 'Cross-Platform', 'Wireless charging inoperative (wired charging normal)', 'Wireless charging tidak berfungsi', 'Device fails to charge on Qi/MagSafe pad even with case removed while USB-C charging works normally.', 'Tidak mengisi di wireless pad walau kabel normal.',
        '["Torn wireless induction coil or disconnected rear-glass coil contacts","Failed wireless receiver/PMIC IC","Thick metal case or misaligned coil"]'::jsonb, '["Coil wireless (NFC/charging) putus/lepas","IC wireless charging rusak","Case tebal/logam menghalangi"]'::jsonb, '["Remove magnetic/metal case and verify pad alignment","Inspect coil continuity and spring contacts; replace wireless coil flex","Check/rework wireless receiver IC on mainboard"]'::jsonb, '["Cek posisi & lepas case","Ganti coil wireless","Rework/ganti IC wireless charging"]'::jsonb, '["Qi induction coil flex","Wireless charging receiver IC"]'::jsonb, '["Coil wireless charging","IC wireless charging"]'::jsonb, '["Precision screwdriver","Hot air station","Microscope","Multimeter"]'::jsonb, '["Obeng","Hot air","Mikroskop","Multimeter"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 3, '45-90 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C03-05', 'C03-05', 'C03', 'sro:ChargingPortFault', ARRAY['sro:ChargingPortFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:usbDataTransfer', 'sro:noUsbDataTransfer', 'Cross-Platform', 'USB data / PC enumeration failure (charging works)', 'Transfer data USB gagal (charging OK)', 'Device charges normally via cable but fails PC MTP/ADB detection and USB OTG accessories.', 'Bisa mengisi tapi tidak terdeteksi PC / tidak bisa OTG.',
        '["Android USB mode set to charge-only or corrupted host drivers","Open USB2.0 D+/D- or USB3 SS differential choke filter","Broken port data pins or SoC USB PHY ESD damage"]'::jsonb, '["Pin data (D+/D-) port aus/korosi","Driver/USB mode salah","IC USB / jalur data putus"]'::jsonb, '["Toggle File Transfer (MTP) mode and test known-good data cable + PC drivers","Measure D+/D- diode-mode readings against baseline; replace USB port flex or common-mode choke","Diagnose ESD diode / SoC USB data path if lines remain open/shorted"]'::jsonb, '["Set mode USB (file transfer) & cek driver","Bersihkan/ganti port","Cek jalur data di board"]'::jsonb, '["USB data lines / choke filters","USB-C port","ESD protection diode"]'::jsonb, '["Port USB","Resistor/IC jalur data"]'::jsonb, '["Precision screwdriver","Hot air station","Microscope","Multimeter (Diode Mode)","Known-good USB data cable"]'::jsonb, '["Obeng","Hot air","Mikroskop","Multimeter","Kabel data"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C04-01', 'C04-01', 'C04', 'sro:ColdJointFault', ARRAY['sro:ColdJointFault', 'sro:StorageWearFault']::TEXT[], 'privative',
        'sro:coreLogicAndPower', 'sro:intermittentReboot', 'Cross-Platform', 'Hardware bootloop (cyclic logo reboot after impact/liquid/heat)', 'Bootloop hardware (mati-hidup di logo)', 'Repeatedly restarts on OEM boot logo; stock firmware flash does not resolve or fails mid-boot.', 'Berulang restart di logo, kadang setelah jatuh/kena air; flash tidak menyelesaikan.',
        '["Cold/cracked BGA solder joints under SoC, RAM, or PMIC","Failing eMMC/UFS storage throwing I/O timeouts during kernel init","Unstable PMIC secondary rail or missing I2C sensor causing watchdog reset"]'::jsonb, '["Solder CPU/eMMC retak (cold joint)","PMIC drop","Tegangan rail tidak stabil","Komponen short ringan"]'::jsonb, '["Eliminate software cause via stock recovery / clean flash probe (preserve user data warning)","Inspect panic/UART log & DC PSU current boot curve; check shorted/missing secondary rails","Reball SoC/PMIC or migrate UFS/eMMC + Cryptographic Quartet if storage/BGA fatigue confirmed"]'::jsonb, '["Bedakan dengan bootloop software (coba flash dulu)","Reflow/reball CPU atau eMMC/UFS","Ganti PMIC","Cek rail dengan power supply"]'::jsonb, '["SoC / CPU BGA","PMIC","eMMC/UFS NAND"]'::jsonb, '["CPU/SoC (reball)","eMMC/UFS","PMIC"]'::jsonb, '["BGA reballing station & stencils","Stereo microscope","DC bench power supply","Schematics / boardview","UART/panic analyzer"]'::jsonb, '["Reball station","Mikroskop","DC power supply","Skematik/boardview","Stencil BGA"]'::jsonb,
        'critical', 'high', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '2-6 jam', 150, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C04-02', 'C04-02', 'C04', 'sro:ShortToGroundFault', ARRAY['sro:ShortToGroundFault', 'sro:SolderBridgeFault']::TEXT[], 'positive',
        'sro:coreLogicAndPower', 'sro:shortedPowerRail', 'Cross-Platform', 'Mainboard rail short circuit (high current draw)', 'Short circuit di board (konsumsi arus tinggi)', 'DC bench PSU draws abnormally high amperage immediately on connection (or upon prompt boot) without booting; localized hot spot.', 'DC supply menunjukkan ampere tinggi tanpa booting; board panas di satu titik.',
        '["Shorted ceramic SMD decoupling capacitor on PP_VDD_MAIN / buck rail","Blown PMIC, RF PA, backlight driver, or charging IC","Electrolytic liquid bridge across fine-pitch pads"]'::jsonb, '["Kapasitor short (sering setelah cairan/jatuh)","IC short","Tin/solder bridge","Jalur terkelupas"]'::jsonb, '["Locate shorted rail via Multimeter Diode Mode / continuity check first (NEVER exceed rated rail voltage)","Perform current-limited, voltage-capped DC bench PSU injection (<= rated rail voltage, strict current limit) + thermal camera / IPA rosin to pinpoint hot node","Remove shorted SMD capacitor or IC; replace with rated component and verify clean rail impedance before re-powering"]'::jsonb, '["Cek impedansi/diode-mode terlebih dahulu untuk menentukan rail yang short (DILARANG menembak tegangan melebihi rating rail)","Injeksi tegangan terukur dengan DC bench supply (<= tegangan nominal rail, batas arus ketat) + kamera termal / rosin IPA untuk mencari titik panas","Angkat & ganti kapasitor SMD/IC yang short serta bersihkan korosi sebelum uji nyala"]'::jsonb, '["SMD filter capacitor","Power rail trace","Shorted IC (PMIC/PA/Charging)"]'::jsonb, '["Kapasitor","IC bermasalah","Resistor"]'::jsonb, '["Current-limited DC bench power supply (voltage-capped)","Thermal imaging camera","Stereo microscope","Hot air station","Multimeter (Diode Mode)"]'::jsonb, '["DC power supply (batas arus & tegangan terkontrol)","Kamera termal (Thermal camera)","Mikroskop","Hot air","Multimeter (Diode Mode)"]'::jsonb,
        'critical', 'medium', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '1-4 jam', 90, 'published',
        false, false, false, true,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C04-03', 'C04-03', 'C04', 'sro:MissingRailFault', ARRAY['sro:MissingRailFault', 'sro:ShortToGroundFault']::TEXT[], 'privative',
        'sro:coreLogicAndPower', 'sro:noPower', 'Cross-Platform', 'Failed PMIC (Power Management IC)', 'PMIC rusak (power management)', 'Dead device, zero boot rail rise, abnormal standby leak, or localized PMIC thermal signature.', 'Mati total / tidak naik tegangan / panas di area PMIC.',
        '["Voltage spike / counterfeit charger surge","Water ingress bridging PMIC BGA balls","Long-term thermal/load stress degrading internal buck converters"]'::jsonb, '["Overvoltage charger buruk","Cairan/korosi","Stress termal","ESD"]'::jsonb, '["Measure PMIC input (VSYS/VBAT) and output buck/LDO rails against schematic sequence","Check external shorts on PMIC output coils before lifting chip","Reball or replace matched PMIC IC cleanly under microscope"]'::jsonb, '["Diagnosa rail output PMIC","Reball/ganti PMIC dengan donor/baru","Periksa komponen pendukung"]'::jsonb, '["PMIC IC","Buck inductor coils"]'::jsonb, '["PMIC","Komponen pasif sekitar"]'::jsonb, '["Stereo microscope","Hot air & BGA reball kit","DC power supply","Multimeter","Schematics / boardview"]'::jsonb, '["Mikroskop","Hot air/reball","DC power supply","Skematik/boardview"]'::jsonb,
        'critical', 'medium', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '2-5 jam', 120, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C04-04', 'C04-04', 'C04', 'sro:PadCrateringFault', ARRAY['sro:PadCrateringFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:coreLogicAndPower', 'sro:openBoardLine', 'Cross-Platform', 'Broken PCB copper trace or ripped BGA pad', 'Jalur PCB putus / pad terkelupas', 'Specific subsystem stops working following prior rework or severe drop/corrosion due to severed copper trace or lifted pad.', 'Fungsi tertentu hilang setelah ganti komponen / korosi; jalur fisik putus.',
        '["Pad cratering during mechanical drop impact","Over-aggressive heat/prying during chip removal","Acidic liquid corrosion etching away copper micro-vias"]'::jsonb, '["Cairan/korosi mengikis jalur","Over-heat saat rework","Cungkil paksa saat bongkar"]'::jsonb, '["Expose surrounding healthy copper trace under microscope using fiberglass/blade scraper","Run 0.01-0.02mm enameled jumper wire and rebuild missing BGA pad lug","Cure green/blue UV solder mask cleanly for mechanical & dielectric stability"]'::jsonb, '["Jumper jalur dengan kawat email","Rebuild pad (UV mask/copper)","Bersihkan & lapis ulang"]'::jsonb, '["PCB copper trace / via","BGA solder pad"]'::jsonb, '["Kawat jumper","Solder mask"]'::jsonb, '["Stereo microscope","0.02mm enameled jumper wire","UV curable solder mask & UV lamp","Fine soldering iron / hot air","Boardview"]'::jsonb, '["Mikroskop","Kawat jumper (0.02mm)","UV solder mask","Hot air","Skematik/boardview"]'::jsonb,
        'high', 'medium', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '1-3 jam', 120, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C04-05', 'C04-05', 'C04', 'sro:StorageWearFault', ARRAY['sro:StorageWearFault', 'sro:FirmwareCorruptionFault']::TEXT[], 'privative',
        'sro:osBootAndSecurity', 'sro:stuckBootLogo', 'Cross-Platform', 'Stuck/hang at boot animation (HW vs SW isolation)', 'HP hidup tapi tidak masuk sistem (stuck/hang logo) - perlu pisah HW/SW', 'Powers on and reaches bootloader/recovery, yet stalls indefinitely during OS boot animation.', 'Nyala, masuk recovery/fastboot bisa, tapi hang di boot animation.',
        '["Corrupted OS system/vendor partition or userdata encryption mismatch","Bad blocks / read-timeout on eMMC or UFS flash chip","Failing SoC/PMIC causing kernel panic mid-init"]'::jsonb, '["Partisi/system korup (software)","eMMC/UFS mulai bad block (hardware)","Region storage rusak"]'::jsonb, '["Diagnose via recovery logs / fastboot; attempt stock firmware flash with data backup warning","Test eMMC/UFS health/SMART life-left counters","Replace & program UFS/eMMC (keeping RPMB/Cryptographic bindings in mind) if storage worn out"]'::jsonb, '["Coba flash firmware penuh + format userdata","Test storage (CID/health)","Ganti & program ulang eMMC/UFS bila storage rusak"]'::jsonb, '["eMMC/UFS storage IC","OS boot firmware","Mainboard"]'::jsonb, '["eMMC/UFS (bila rusak)"]'::jsonb, '["Firmware flashing suite","eMMC/UFS socket programmer","Stereo microscope","Hot air station"]'::jsonb, '["Tool flashing","eMMC/UFS programmer","Mikroskop","Hot air"]'::jsonb,
        'high', 'high', 'HIGH', 'TECHNICIAN_REQUIRED', 'HIGH_VARIABLE', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-3 jam', 90, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C04-06', 'C04-06', 'C04', 'sro:PadCrateringFault', ARRAY['sro:PadCrateringFault', 'sro:ColdJointFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:coreLogicAndPower', 'sro:multiFunctionFailurePostDrop', 'Cross-Platform', 'Post-drop multi-subsystem failure / micro-fractured board', 'Kerusakan setelah jatuh (komponen lepas/retak board)', 'Multiple unrelated subsystems (e.g., audio + cellular + touch) fail simultaneously right after a hard drop.', 'Beberapa fungsi hilang sekaligus pasca jatuh keras; kadang board retak.',
        '["Inter-layer PCB flex cracking (especially sandwich/dual-layer logic boards)","Detached SMD filter inductors or BGA interposer solder ball fractures"]'::jsonb, '["Komponen SMD lepas dari pad","Solder shield retak","Microcrack jalur dalam PCB"]'::jsonb, '["Inspect impact corners & sandwich interposer seams under stereo microscope","Split sandwich board if dual-layer (with preheater), re-solder displaced SMDs, and bridge broken interposer pads"]'::jsonb, '["Inspeksi mikroskop area benturan","Solder ulang/ganti komponen lepas","Jumper bila jalur dalam putus"]'::jsonb, '["Sandwich interposer layer","Displaced SMD components","PCB traces"]'::jsonb, '["Komponen SMD terkait","Shield"]'::jsonb, '["Stereo microscope","Board preheater / hot air","Micro-soldering iron","Schematics / boardview"]'::jsonb, '["Mikroskop","Hot air","Soldering iron","Skematik/boardview"]'::jsonb,
        'high', 'medium', 'HIGH', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-3 jam', 120, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C05-01', 'C05-01', 'C05', 'sro:BasebandFault', ARRAY['sro:BasebandFault', 'sro:MissingRailFault', 'sro:ColdJointFault']::TEXT[], 'privative',
        'sro:telephony', 'sro:noCellularSignal', 'Cross-Platform', 'No cellular service / searching continuously', 'Tidak ada sinyal seluler / no service', 'Signal bars show X / "No Service" or infinite network search despite known-good active SIM.', 'Sinyal silang, ''No service'', atau cari jaringan terus.',
        '["Detached coaxial RF jumper or damaged antenna module","Missing RFFE bus / Baseband PMIC power rail or cold baseband CPU joints","Corrupted NVRAM/EFS or failed RF PA / Transceiver IC","Carrier/blacklist lock (normative)"]'::jsonb, '["Antena/konektor antena lepas","IC PA/RF rusak","IMEI null/baseband corrupt","Slot SIM rusak","Jalur RF putus pasca jatuh/air"]'::jsonb, '["Verify active SIM, airplane mode, and carrier blacklist check first","Inspect & reseat coaxial RF cables and sub-board antenna flex","Restore valid NVRAM/QCN if baseband software corrupted","Measure Baseband PMIC rails & RFFE diode readings; reball/replace RF Transceiver, PA, or Baseband IC"]'::jsonb, '["Cek SIM & jaringan dulu","Reseat konektor antena & coaxial","Repair IMEI/baseband (NVRAM)","Rework/ganti IC PA atau RF transceiver"]'::jsonb, '["Baseband processor","RF PA / Transceiver IC","Coaxial cable & antenna"]'::jsonb, '["IC PA/RF","Antena/coaxial","Slot SIM"]'::jsonb, '["QCN / baseband diagnostic tool","Stereo microscope","Hot air station","Multimeter (Diode Mode)","Boardview"]'::jsonb, '["Tool QCN/baseband","Mikroskop","Hot air","Skematik/boardview"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-3 jam', 90, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C05-02', 'C05-02', 'C05', 'sro:BasebandFault', ARRAY['sro:BasebandFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:telephony', 'sro:weakCellularSignal', 'Cross-Platform', 'Weak cellular signal or frequent call drops', 'Sinyal lemah / sering drop', 'Signal fluctuates wildly, calls drop, or mobile data crawls in strong-coverage zones.', 'Sinyal naik-turun, panggilan putus, internet lambat di area normal.',
        '["Damaged/oxidized coaxial RF pigtail or bent spring antenna clips","Incorrect band/APN config or RF antenna diversity switch failure"]'::jsonb, '["Konektor antena longgar","Kontak per antena pada frame kotor/bengkok","Degradasi modul RF","Software/band setting"]'::jsonb, '["Clean chassis RF spring contacts and reseat coaxial RF cable","Reset APN/network settings and flash modem update","Check RF front-end diversity switch / PA if hardware attenuation persists"]'::jsonb, '["Bersihkan & rapikan kontak antena","Reseat konektor coaxial","Cek band/APN, update firmware","Diagnosa RF bila tetap"]'::jsonb, '["RF antenna / coaxial cable","Spring contacts","RF switch"]'::jsonb, '["Antena/kontak per","Konektor coaxial"]'::jsonb, '["Precision screwdriver","Microscope","Multimeter","Carrier diagnostic app"]'::jsonb, '["Obeng","Mikroskop","Multimeter","Tool software"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C05-02b', 'C05-02b', 'C05', 'sro:IMEICorruptionFault', ARRAY['sro:IMEICorruptionFault', 'sro:BasebandFault', 'sro:CorruptedBitFault']::TEXT[], 'privative',
        'sro:telephony', 'sro:nullImei', 'Cross-Platform', 'Null / 00 / invalid IMEI (COMPLIANCE: original IMEI only)', 'IMEI hilang / null (00) - invalid', 'Dialing *#06# displays Null/000000; device cannot register on any cellular tower across physical SIM or eSIM slots.', 'IMEI menjadi 0 atau null, sinyal tidak bisa registrasi.',
        '["Erased/corrupted EFS/NVRAM partition after botched flash","Failed baseband CPU / missing baseband SPI/IPC link to SoC"]'::jsonb, '["EFS/NVRAM korup","Flash salah / root gagal","Kerusakan storage area modem"]'::jsonb, '["LEGAL COMPLIANCE GATE: Verify original device proof; restore ONLY factory-assigned original IMEI(s) across Dual-SIM/eSIM slots (IMEI cloning/spoofing strictly prohibited)","Restore shop EFS/QCN backup and flash matched stock modem firmware","Reball/repair baseband processor lines if hardware Baseband Unknown"]'::jsonb, '["Restore EFS/QCN backup","Repair IMEI sesuai stiker (legal: hanya kembalikan IMEI asli)","Flash modem firmware"]'::jsonb, '["Baseband processor (0..N IMEI slots)","EFS/NVRAM partition"]'::jsonb, '["-"]'::jsonb, '["Authorized QCN / EFS repair box","Verified USB data cable","OEM flashing suite"]'::jsonb, '["Box/tool repair (QCN, dll)","Kabel data","PC tool"]'::jsonb,
        'high', 'high', 'HIGH', 'TECHNICIAN_REQUIRED', 'LOW', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '30-90 mnt', 60, 'published',
        false, false, false, false,
        false, true, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C05-03', 'C05-03', 'C05', 'sro:WifiBluetoothComboFault', ARRAY['sro:WifiBluetoothComboFault', 'sro:ColdJointFault']::TEXT[], 'privative',
        'sro:wirelessLAN', 'sro:wifiGreyedOut', 'Cross-Platform', 'Wi-Fi toggle greyed out / fails to enable / MAC null', 'WiFi tidak bisa nyala / abu-abu / MAC null', 'Wi-Fi toggle flips back off, appears greyed out, or displays 02:00:00:00:00:00 MAC address.', 'Toggle WiFi mati sendiri, tidak mencari, atau MAC 02:00:00...',
        '["Cold BGA joints or internal failure on Wi-Fi/BT Combo IC","Missing Wi-Fi VIO/VBAT rail or PCIe/SDIO link failure","Corrupted persist/nvram Wi-Fi firmware or detached coax antenna"]'::jsonb, '["IC WiFi/BT (combo) rusak","Solder IC retak (panas)","Firmware WiFi korup","Antena WiFi lepas"]'::jsonb, '["Inspect antenna coax and test Wi-Fi firmware / persist partition","Check Wi-Fi/BT IC power rails & PCIE clock/reset lines","Reball or replace Wi-Fi/BT Combo IC cleanly under microscope"]'::jsonb, '["Flash/restore firmware WiFi","Reflow/ganti IC WiFi-BT combo","Cek antena & konektor"]'::jsonb, '["Wi-Fi/BT combo IC","Wi-Fi antenna & coax","Persist config"]'::jsonb, '["IC WiFi/BT combo","Antena WiFi"]'::jsonb, '["Stereo microscope","Hot air rework station","Firmware diagnostic tools","Schematics / boardview"]'::jsonb, '["Mikroskop","Hot air","Tool software","Skematik"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-2 jam', 75, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C05-04', 'C05-04', 'C05', 'sro:WifiBluetoothComboFault', ARRAY['sro:WifiBluetoothComboFault']::TEXT[], 'privative',
        'sro:bluetoothLink', 'sro:bluetoothFailure', 'Cross-Platform', 'Bluetooth not pairing or intermittently disconnecting', 'Bluetooth tidak berfungsi', 'Bluetooth refuses to turn on or fails to discover/pair accessories (frequently co-occurs with Wi-Fi Combo IC fault).', 'BT tidak menyala / tidak pairing (sering bersama WiFi karena combo chip).',
        '["Shared Wi-Fi/Bluetooth Combo IC defect","Detached BT antenna clip or OS Bluetooth stack cache corruption"]'::jsonb, '["IC combo WiFi/BT rusak","Firmware/cache BT","Antena bersama bermasalah"]'::jsonb, '["Reset network settings, clear Bluetooth cache, and test across safe mode","Inspect BT/Wi-Fi shared antenna path","Rework/replace shared Wi-Fi/BT Combo IC if concurrent Wi-Fi symptoms exist"]'::jsonb, '["Reset jaringan / clear cache BT","Flash firmware","Rework/ganti IC combo"]'::jsonb, '["Wi-Fi/BT combo IC","Antenna flex"]'::jsonb, '["IC WiFi/BT combo"]'::jsonb, '["OS network diagnostics","Stereo microscope","Hot air station"]'::jsonb, '["Tool software","Mikroskop","Hot air"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-90 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C05-05', 'C05-05', 'C05', 'sro:GNSSFault', ARRAY['sro:GNSSFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:locationSensing', 'sro:gpsNoLock', 'Cross-Platform', 'GPS fails to lock or location drifts wildly', 'GPS tidak lock / lokasi melenceng', 'Navigation apps cannot fix satellites or report inaccurate street offsets.', 'Peta tidak menemukan lokasi atau akurasi sangat buruk.',
        '["Loose/damaged GPS antenna spring contact on frame","GNSS RF amplifier/filter fault","Stale AGPS ephemeris cache or shielded metal case"]'::jsonb, '["Antena GPS lepas","IC GNSS bermasalah","Software/AGPS cache","Casing logam menghalangi"]'::jsonb, '["Remove metal case, clear AGPS cache, and calibrate compass","Reseat/replace GPS antenna spring clip & coaxial line","Diagnose GNSS LNA / RF transceiver path"]'::jsonb, '["Reset AGPS, kalibrasi kompas","Cek/ganti antena GPS","Diagnosa modul GNSS"]'::jsonb, '["GPS antenna module","GNSS LNA / SoC module"]'::jsonb, '["Antena GPS","Modul GNSS (board)"]'::jsonb, '["Precision screwdriver","GNSS satellite diagnostic app","Microscope"]'::jsonb, '["Obeng","Tool software","Mikroskop"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'HIGH_VARIABLE', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C05-06', 'C05-06', 'C05', 'sro:NFCFault', ARRAY['sro:NFCFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:nfcTransaction', 'sro:nfcReadFailure', 'Cross-Platform', 'NFC tap / card emulation not reading', 'NFC tidak terbaca', 'Contactless cards, e-money top-ups, or NFC payment terminals fail to respond.', 'NFC tidak mendeteksi kartu/pembayaran.',
        '["Torn or disconnected NFC coil on rear housing (often co-located with wireless charging coil)","Failed NFC controller IC on board","OS toggle/wallet configuration error"]'::jsonb, '["Coil NFC (di back cover/baterai) lepas/putus","IC NFC rusak","Pengaturan/aplikasi"]'::jsonb, '["Verify NFC OS toggle and strip thick/metallic rear covers","Inspect spring fingers & continuity of NFC/Qi flex coil; replace coil assembly","Rework/replace NFC controller IC if board-level fault confirmed"]'::jsonb, '["Cek toggle & app NFC","Ganti coil NFC / konektor","Rework/ganti IC NFC"]'::jsonb, '["NFC induction coil","NFC controller IC"]'::jsonb, '["Coil NFC","IC NFC"]'::jsonb, '["Precision screwdriver","Hot air station","Microscope","Multimeter"]'::jsonb, '["Obeng","Hot air","Mikroskop","Multimeter"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-90 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C06-01', 'C06-01', 'C06', 'sro:CameraModuleFault', ARRAY['sro:CameraModuleFault', 'sro:MissingRailFault']::TEXT[], 'privative',
        'sro:cameraImaging', 'sro:cameraBlackScreen', 'Cross-Platform', 'Rear camera black screen or camera app force-close', 'Kamera belakang hitam / force close', 'Opening camera displays black viewport, freeze, or immediate crash error.', 'Aplikasi kamera hitam, error, atau menutup paksa.',
        '["Failed rear camera image sensor module","Loose/corroded camera FPC connector","App cache/HAL crash","Missing 1.8V/2.8V camera LDO rail on board"]'::jsonb, '["Modul kamera rusak","Konektor FPC longgar/kotor","Bug software/cache","IC kamera/power kamera di board"]'::jsonb, '["Clear camera app cache/test safe mode or alternate camera test app","Clean & reseat camera FPC connectors (and check other sensors on shared I2C bus)","Swap known-good rear camera module","Measure camera power LDOs & MIPI diode drops if fault persists"]'::jsonb, '["Clear cache kamera / update","Reseat & bersihkan konektor","Ganti modul kamera","Cek jalur power kamera"]'::jsonb, '["Rear camera module","FPC connector","Camera LDO power IC"]'::jsonb, '["Modul kamera belakang","Konektor FPC"]'::jsonb, '["Precision screwdriver","ESD tweezers","Plastic pick","Stereo microscope (board check)"]'::jsonb, '["Obeng","Pinset","Pick","Mikroskop (board)"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM_HIGH', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 35, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C06-02', 'C06-02', 'C06', 'sro:CameraModuleFault', ARRAY['sro:CameraModuleFault']::TEXT[], 'privative',
        'sro:cameraImaging', 'sro:cameraNoFocus', 'Cross-Platform', 'Blurry photos / autofocus (VCM) or OIS jitter failure', 'Kamera buram / tidak fokus (AF rusak)', 'Images stay perpetually out of focus; lens buzzes or vibrates abnormally.', 'Hasil selalu blur, autofokus berdengung tidak mengunci.',
        '["Jammed VCM autofocus voice-coil motor or fractured OIS suspension magnets","Dust/smudge inside lens barrel","Magnetic phone mount damaging OIS actuator"]'::jsonb, '["Mekanisme VCM/AF macet","Debu/embun di lensa","Modul terbentur","OIS rusak"]'::jsonb, '["Inspect external sapphire lens window for haze/cracks","Replace sealed camera module (VCM & OIS are unit-integrated)"]'::jsonb, '["Bersihkan lensa/sensor","Ganti modul kamera (AF/OIS menyatu)"]'::jsonb, '["Camera VCM/OIS module"]'::jsonb, '["Modul kamera"]'::jsonb, '["Precision screwdriver","ESD tweezers","Air blower","Lens cleaning kit"]'::jsonb, '["Obeng","Pinset","Blower","Cleaning kit"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C06-03', 'C06-03', 'C06', 'sro:CameraModuleFault', ARRAY['sro:CameraModuleFault']::TEXT[], 'positive',
        'sro:cameraImaging', 'sro:cameraSensorSpots', 'Cross-Platform', 'Permanent spots, purple dots, or lines on photos (CMOS defect)', 'Bintik/garis pada foto (sensor cacat)', 'Fixed black/purple blotches or vertical artifacts appear in identical coordinates on every frame.', 'Titik mati, garis, atau noda permanen di setiap foto.',
        '["Dust particles settled directly on bare CMOS silicon","Laser burn / manufacturing defect on CMOS pixel array"]'::jsonb, '["Sensor CMOS cacat/debu di dalam","Modul cacat produksi/aus"]'::jsonb, '["Inspect outer rear glass cover vs inner CMOS; clean outer optics safely","Replace camera module if spot resides inside sealed sensor assembly"]'::jsonb, '["Bersihkan bila debu di kaca luar","Ganti modul kamera bila sensor cacat"]'::jsonb, '["CMOS camera module","Rear camera cover glass"]'::jsonb, '["Modul kamera"]'::jsonb, '["Precision screwdriver","Filtered air blower","Cleanroom swabs"]'::jsonb, '["Obeng","Blower","Cleaning kit"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C06-04', 'C06-04', 'C06', 'sro:CameraModuleFault', ARRAY['sro:CameraModuleFault']::TEXT[], 'privative',
        'sro:cameraImaging', 'sro:frontCameraFailure', 'Cross-Platform', 'Front selfie camera black or failing (rear camera normal)', 'Kamera depan tidak berfungsi', 'Switching to selfie camera shows black frame or crashes while rear cameras work normally.', 'Kamera selfie hitam/error sedangkan belakang normal.',
        '["Failed front camera sensor/flex","Loose front camera FPC latch","OS HAL/software state lock"]'::jsonb, '["Modul kamera depan rusak","Konektor longgar","Software"]'::jsonb, '["Test in safe mode / clear camera cache","Reseat front camera FPC connector","Replace front camera module cleanly"]'::jsonb, '["Reseat konektor","Ganti modul kamera depan","Clear cache/update"]'::jsonb, '["Front camera module","FPC connector"]'::jsonb, '["Modul kamera depan","Konektor FPC"]'::jsonb, '["Precision screwdriver","ESD tweezers","Plastic pick"]'::jsonb, '["Obeng","Pinset","Pick"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-40 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C06-05', 'C06-05', 'C06', 'sro:CorrosionFault', ARRAY['sro:CorrosionFault', 'sro:CameraModuleFault']::TEXT[], 'positive',
        'sro:cameraImaging', 'sro:cameraFogging', 'Cross-Platform', 'Condensation / fog inside camera lens housing', 'Embun/kabut di dalam lensa', 'Photos look misty; visible water droplets or condensation mist form behind camera bezel glass.', 'Foto berkabut, ada uap air di balik kaca kamera.',
        '["Breached camera bezel gasket allowing humidity ingress","Residual internal moisture post-water exposure subjected to temperature shift"]'::jsonb, '["Masuk lembap (segel kamera rusak)","Bekas kena air/perubahan suhu"]'::jsonb, '["Evacuate moisture gently at safe warm temperature and inspect mainboard for LDI/corrosion","Replace camera cover glass + OEM waterproof gasket/seal","Replace camera module if fog entered internal optical barrel"]'::jsonb, '["Keringkan, ganti kaca kamera & segel","Ganti modul bila embun di dalam modul"]'::jsonb, '["Camera cover glass","Camera module","Perimeter gasket seal"]'::jsonb, '["Kaca kamera","Modul kamera","Segel/gasket"]'::jsonb, '["Precision screwdriver","Controlled warm plate (low heat)","Camera bezel adhesive/gasket","Replacement bezel glass"]'::jsonb, '["Obeng","Heat gun","Lem segel","Kaca kamera"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 35, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C07-01', 'C07-01', 'C07', 'sro:AudioPathFault', ARRAY['sro:AudioPathFault']::TEXT[], 'privative',
        'sro:audioPlaybackCapture', 'sro:speakerSilentOrDistorted', 'Cross-Platform', 'Loudspeaker silent, distorted, crackling, or faint', 'Speaker tidak bunyi / pecah / kecil', 'Bottom media speaker produces no output, muffled volume, or metallic buzz/distortion.', 'Loudspeaker bawah tidak bunyi, suara serak/pecah, atau volume kecil.',
        '["Clogged speaker mesh grille or iron filings on diaphragm","Blown voice coil in loudspeaker module","Failed smart audio amplifier IC or loose spring contacts"]'::jsonb, '["Modul speaker rusak/kemasukan debu","Grill tersumbat kotoran","IC audio (amplifier) rusak","Konektor/per kontak kotor"]'::jsonb, '["Brush/vacuum loudspeaker grille & check diaphragm membrane","Replace modular bottom loudspeaker box","Diagnose speaker boost/I2S lines & rework audio amplifier IC if new speaker stays silent"]'::jsonb, '["Bersihkan grill speaker","Ganti modul speaker","Rework/ganti IC audio amplifier"]'::jsonb, '["Loudspeaker transducer module","Audio amplifier IC"]'::jsonb, '["Modul speaker","IC audio amplifier"]'::jsonb, '["Precision screwdriver","Fine brush / Rodico putty","Hot air (board)","Microscope (board)"]'::jsonb, '["Obeng","Sikat","Hot air (board)","Mikroskop (board)"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 35, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C07-02', 'C07-02', 'C07', 'sro:AudioPathFault', ARRAY['sro:AudioPathFault']::TEXT[], 'privative',
        'sro:audioPlaybackCapture', 'sro:earpieceSilent', 'Cross-Platform', 'Earpiece receiver silent during phone calls', 'Earpiece tidak terdengar saat telepon', 'Caller voice cannot be heard against the ear while loudspeaker mode works normally.', 'Lawan bicara tidak terdengar di telinga (speakerphone normal).',
        '["Dust/wax blocked top earpiece acoustic mesh","Damaged earpiece speaker or loose display-flex spring contact","Open earpiece line / audio codec output fault"]'::jsonb, '["Earpiece rusak/tersumbat","Konektor longgar","Jalur/IC audio earpiece"]'::jsonb, '["Clean top acoustic mesh with IPA & soft brush","Swap earpiece receiver module","Check board spring pads & audio codec path if line open"]'::jsonb, '["Bersihkan kasa earpiece","Ganti earpiece","Cek jalur/IC bila board-level"]'::jsonb, '["Earpiece transducer","Audio codec IC"]'::jsonb, '["Earpiece/speaker atas","IC audio"]'::jsonb, '["Precision screwdriver","Cleaning brush + IPA","Microscope (board)"]'::jsonb, '["Obeng","Sikat","Mikroskop (board)"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-40 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C07-03', 'C07-03', 'C07', 'sro:AudioPathFault', ARRAY['sro:AudioPathFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:audioPlaybackCapture', 'sro:micNotCapturing', 'Cross-Platform', 'Microphone not capturing voice on calls or recordings', 'Mikrofon tidak menangkap suara', 'Other party hears silence or static; voice recorder captures dead air (isolate primary vs secondary mic).', 'Lawan bicara tidak mendengar; rekaman senyap (cek tiap mic).',
        '["Clogged pinhole mesh blocking acoustic port","Failed MEMS microphone on sub-board or top flex","Torn sub-board flex or cold audio codec joint","Revoked app OS microphone permission"]'::jsonb, '["Mic rusak/tersumbat","Konektor/jalur mic","IC audio (codec)","Software permission"]'::jsonb, '["Verify OS mic permissions and test primary vs noise-canceling mics separately","Clear external acoustic channel safely without piercing diaphragm","Replace sub-board / flex MEMS mic or rework board audio codec"]'::jsonb, '["Cek permission & bersihkan lubang mic","Ganti mic / modul","Rework codec audio bila board"]'::jsonb, '["MEMS microphone","Sub-board flex","Audio codec IC"]'::jsonb, '["Mikrofon","IC audio codec"]'::jsonb, '["Precision screwdriver","Brush","Hot air station","Stereo microscope"]'::jsonb, '["Obeng","Sikat","Hot air","Mikroskop"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C07-04', 'C07-04', 'C07', 'sro:AudioPathFault', ARRAY['sro:AudioPathFault', 'sro:ColdJointFault', 'sro:MissingRailFault']::TEXT[], 'privative',
        'sro:audioPlaybackCapture', 'sro:totalAudioFailure', 'Cross-Platform', 'Total audio loss across all modes (Audio Codec IC fault)', 'Suara hanya keluar di salah satu mode / IC audio rusak', 'Speaker, earpiece, and all microphones fail simultaneously (may freeze voice memos or boot slow).', 'Tidak ada audio sama sekali (speaker, earpiece, mic semua mati).',
        '["Damaged audio codec IC or cold BGA solder balls (\"Audio IC disease\")","Missing codec 1.8V supply or broken I2S trace","Localized liquid oxidation around codec"]'::jsonb, '["IC audio codec/amplifier rusak","Jalur power audio putus","Cairan di area codec"]'::jsonb, '["Verify codec buck/LDO supplies & diode-mode readings on I2S lines","Perform ultrasonic/IPA local cleaning, bridge fractured pads (C12/I2S lines), and reball/replace audio codec IC"]'::jsonb, '["Diagnosa rail audio","Reball/ganti IC audio codec","Bersihkan korosi"]'::jsonb, '["Audio codec IC","Audio amplifier ICs"]'::jsonb, '["IC audio codec","IC amplifier"]'::jsonb, '["Stereo microscope","Hot air rework","DC bench power supply","Schematics / boardview"]'::jsonb, '["Mikroskop","Hot air","DC power supply","Skematik/boardview"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-2 jam', 90, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C07-05', 'C07-05', 'C07', 'sro:AudioPathFault', ARRAY['sro:AudioPathFault', 'sro:ChargingPortFault']::TEXT[], 'privative',
        'sro:audioPlaybackCapture', 'sro:headsetDetectError', 'Cross-Platform', 'Headphone jack or USB-C DAC audio stuck / no detection', 'Jack headphone / suara via earphone bermasalah', 'Wired earphones not detected, play mono only, or phone stays stuck in headset mode suppressing loudspeaker.', 'Earphone tidak terdeteksi, mono, atau stuck mode headset.',
        '["Lint/oxidation shorting 3.5mm jack detect pin","Faulty external Type-C DAC dongle","Shorted/failed headset detection switch IC"]'::jsonb, '["Jack 3.5mm kotor/aus (model berjack)","IC jack-detect","Adaptor Type-C DAC rusak"]'::jsonb, '["Clean 3.5mm cavity or test known-good passive/DAC USB-C audio adapter","Replace 3.5mm socket or USB port sub-board","Inspect/replace headset detect IC on logic board"]'::jsonb, '["Bersihkan/ganti jack","Cek IC deteksi headset","Tes adaptor/DAC"]'::jsonb, '["3.5mm audio jack","Headset detect IC","USB-C DAC adapter"]'::jsonb, '["Jack 3.5mm","IC detect","Adaptor DAC"]'::jsonb, '["Precision screwdriver","Contact cleaner","Hot air station","Microscope"]'::jsonb, '["Obeng","Cleaner","Hot air","Mikroskop"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 35, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C08-01', 'C08-01', 'C08', 'sro:SensorFault', ARRAY['sro:SensorFault']::TEXT[], 'privative',
        'sro:motionProximitySensing', 'sro:proximityFailure', 'Cross-Platform', 'Proximity sensor error (screen stays lit or black during calls)', 'Proximity error (layar tidak mati saat telepon)', 'Screen fails to turn off against cheek during voice calls (accidental hang-ups) or locks black until call ends.', 'Layar tetap menyala/tersentuh pipi saat menelepon, atau mati terus.',
        '["Opaque/tinted tempered glass covering IR emitter window","Dust intrusion or misaligned optical sensor gasket","Sensor calibration drift or torn proximity flex"]'::jsonb, '["Sensor proximity kotor/tertutup pelindung","Modul sensor rusak","Kalibrasi software","Flex/konektor"]'::jsonb, '["Remove obstructing screen protector and clean upper bezel window","Run OEM engineering-mode proximity recalibration","Replace proximity/ALS flex assembly with optical rubber gasket intact"]'::jsonb, '["Bersihkan area sensor & cek tempered glass","Kalibrasi sensor","Ganti modul/flex sensor"]'::jsonb, '["Proximity IR sensor module","Optical rubber gasket"]'::jsonb, '["Sensor proximity/flex","Earpiece-flex (bila menyatu)"]'::jsonb, '["Precision screwdriver","Engineering mode / calibration utility"]'::jsonb, '["Obeng","Tool kalibrasi/engineering mode"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-40 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C08-02', 'C08-02', 'C08', 'sro:SensorFault', ARRAY['sro:SensorFault']::TEXT[], 'privative',
        'sro:motionProximitySensing', 'sro:imuRotationFailure', 'Cross-Platform', 'Auto-rotate or motion-gaming stuck (accelerometer/gyro fault)', 'Auto-rotate / game gerak tidak jalan (accel/gyro)', 'Display refuses to autorotate or motion games fail to register tilt.', 'Layar tidak berputar, game gerak tidak respons, kompas kacau.',
        '["Missing gyroscope calibration / persist corruption","Failed 6-axis IMU sensor IC on mainboard","I2C bus pull-up/line fault"]'::jsonb, '["Sensor IMU rusak","Kalibrasi melenceng","Solder sensor retak"]'::jsonb, '["Verify autorotate lock toggle & test raw XYZ readout in hardware diagnostics; run calibration","Reball/replace 6-axis IMU sensor IC if hardware unresponsive"]'::jsonb, '["Kalibrasi sensor","Cek di engineering mode","Rework/ganti IC sensor bila board"]'::jsonb, '["Accelerometer / Gyroscope IMU IC"]'::jsonb, '["IC sensor (IMU)"]'::jsonb, '["Sensor diagnostic / calibration utility","Stereo microscope","Hot air rework"]'::jsonb, '["Tool software","Mikroskop","Hot air"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C08-03', 'C08-03', 'C08', 'sro:SensorFault', ARRAY['sro:SensorFault']::TEXT[], 'normative',
        'sro:motionProximitySensing', 'sro:compassInaccurate', 'Cross-Platform', 'Compass heading inaccurate or spinning erratically', 'Kompas tidak akurat / arah salah', 'Maps navigation arrow points wrong direction or drifts wildly.', 'Arah peta salah, kompas berputar liar.',
        '["Magnetic interference from MagSafe/wallet magnets","Uncalibrated 3-axis magnetometer","Failed compass IC"]'::jsonb, '["Perlu kalibrasi","Gangguan magnet (case/magnet)","Sensor magnetometer rusak"]'::jsonb, '["Remove magnetic cases/mounts and perform figure-8 calibration sweeps","Replace magnetometer IC if static error persists cleanly away from magnets"]'::jsonb, '["Kalibrasi gerakan angka-8","Jauhkan magnet","Ganti sensor bila rusak"]'::jsonb, '["Magnetometer sensor"]'::jsonb, '["Magnetometer (board)"]'::jsonb, '["Maps / compass calibration software"]'::jsonb, '["Tool software"]'::jsonb,
        'low', 'low', 'LOW', 'SELF_SERVICE_OK', 'HIGH_VARIABLE', 'SELF_SERVICE', 'L1_BASIC', 'tier_1_triage',
        1, 1, '10-30 mnt', 15, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C08-04', 'C08-04', 'C08', 'sro:SensorFault', ARRAY['sro:SensorFault']::TEXT[], 'privative',
        'sro:motionProximitySensing', 'sro:alsFailure', 'Cross-Platform', 'Ambient light sensor (auto-brightness) not adjusting', 'Sensor cahaya / auto-brightness tidak jalan', 'Display brightness fails to track bright sunlight or dark room transitions.', 'Kecerahan tidak menyesuaikan cahaya sekitar.',
        '["Dirty/blocked bezel sensor window","Adaptive brightness algorithm bug","Failed ALS module/flex"]'::jsonb, '["Sensor cahaya tertutup/kotor","Modul sensor rusak","Software"]'::jsonb, '["Clean sensor window and reset adaptive brightness learning model","Replace ambient light sensor flex if lux readings stay frozen"]'::jsonb, '["Bersihkan area sensor","Toggle adaptive brightness/reset","Ganti modul sensor/flex"]'::jsonb, '["Ambient light sensor module"]'::jsonb, '["Sensor cahaya/flex"]'::jsonb, '["Precision screwdriver","Diagnostic sensor lux app"]'::jsonb, '["Obeng","Tool software"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-40 mnt', 25, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C09-01', 'C09-01', 'C09', 'sro:MechanicalButtonFault', ARRAY['sro:MechanicalButtonFault']::TEXT[], 'privative',
        'sro:mechanicalActuation', 'sro:stuckMechanicalButton', 'Cross-Platform', 'Power or volume physical buttons stuck, mushy, or auto-pressing', 'Tombol power / volume macet atau tidak respons', 'Side keys require excessive force, double-click, stay depressed, or trigger infinite recovery bootloops.', 'Tombol keras, tidak menekan, double-press, atau menekan sendiri.',
        '["Sugar/dust contamination jamming dome switch","Fatigued side-key flex tactile domes","Dented aluminum frame pinching keycaps"]'::jsonb, '["Dome/switch aus","Flex tombol rusak","Debu/lem masuk","Frame bengkok menekan tombol"]'::jsonb, '["Flush external keycap seam with tiny drop of IPA (powered off)","Replace internal power/volume dome flex cable","Straighten deformed mid-frame lip or replace frame if dented"]'::jsonb, '["Bersihkan mekanik","Ganti flex tombol power/volume","Perbaiki/ganti frame bila bengkok"]'::jsonb, '["Power/volume switch flex","External keycaps","Frame bezel"]'::jsonb, '["Flex tombol power/volume","Dome switch"]'::jsonb, '["Precision screwdriver","Controlled heat gun (frame back cover only)","Tweezers","Plastic pick"]'::jsonb, '["Obeng","Heat gun","Pinset","Pick"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '30-60 mnt', 35, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C09-02', 'C09-02', 'C09', 'sro:OpenCircuitFault', ARRAY['sro:OpenCircuitFault', 'sro:MechanicalButtonFault']::TEXT[], 'privative',
        'sro:mechanicalActuation', 'sro:noVibration', 'Cross-Platform', 'Vibration / haptic Taptic motor completely dead', 'Motor getar tidak berfungsi', 'Zero vibration feedback for calls, notifications, or keyboard haptics.', 'Tidak ada getar/haptic.',
        '["OS haptic toggle disabled","Burned linear resonant actuator (LRA) / ERM motor coil or loose spring pads","Failed haptic driver IC"]'::jsonb, '["Motor vibrator rusak","Konektor lepas","Driver haptic IC","Setting"]'::jsonb, '["Verify OS vibration settings & Do Not Disturb mode","Reseat spring pins or replace haptic motor module","Diagnose haptic driver IC on board if known-good motor stays silent"]'::jsonb, '["Cek setting haptic","Reseat/ganti motor getar","Cek IC haptic bila board"]'::jsonb, '["Haptic linear motor","Haptic driver IC"]'::jsonb, '["Motor getar (vibrator)","IC haptic"]'::jsonb, '["Precision screwdriver","ESD tweezers","Hot air (board)"]'::jsonb, '["Obeng","Pinset","Hot air (board)"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-40 mnt', 30, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C09-03', 'C09-03', 'C09', 'sro:MechanicalButtonFault', ARRAY['sro:MechanicalButtonFault', 'sro:OpenCircuitFault']::TEXT[], 'privative',
        'sro:telephony', 'sro:simSlotNotDetected', 'Cross-Platform', 'SIM or microSD card not detected due to damaged tray slot', 'SIM/SD tidak terbaca (slot rusak)', '"No SIM / No SD" warning despite known-good SIM cards.', '''No SIM'' walau kartu OK, atau SD tidak terdeteksi.',
        '["Snapped gold reader pins (often caused by forced nano-adapter extraction)","Dirty reader contacts or broken board SIM-detect switch trace"]'::jsonb, '["Pin slot bengkok/patah","Slot kotor/korosi","Jalur slot putus","IC terkait"]'::jsonb, '["Inspect pins under microscope; gently clean or realign slightly bent contacts","Desolder damaged SIM/SD reader cage and solder OEM replacement","Check SIM_DETECT & VCC_SIM lines to baseband"]'::jsonb, '["Bersihkan & luruskan pin","Ganti slot/konektor SIM-SD","Cek jalur ke board"]'::jsonb, '["SIM/SD card reader cage"]'::jsonb, '["Slot/konektor SIM-SD"]'::jsonb, '["Hot air station","Stereo microscope","Micro-soldering iron","Tweezers"]'::jsonb, '["Hot air","Mikroskop","Soldering","Pinset"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C09-04', 'C09-04', 'C09', 'sro:CrackFault', ARRAY['sro:CrackFault']::TEXT[], 'positive',
        'sro:mechanicalActuation', 'sro:bentChassis', 'Cross-Platform', 'Bent mid-frame chassis or separating housing gap', 'Frame bengkok / casing renggang', 'Visible curvature along frame rail; display or rear glass lifting out of alignment.', 'Frame melengkung, back cover/layar terangkat, celah tidak rata.',
        '["Swollen battery pushing frame outward (CHECK LAYER 0.5 FIRST)","Severe bending impact in rear pocket or crash"]'::jsonb, '["Jatuh/tertekan","Baterai kembung (lihat C02-02)","Lem lepas karena panas"]'::jsonb, '["MANDATORY CHECK: Inspect for swollen battery cell (KB-C02-02) BEFORE clamping or applying pressure","Re-true aluminum housing carefully on flat jig or transfer components into new mid-frame chassis","Re-seal display/back glass with OEM frame adhesive"]'::jsonb, '["Cek baterai kembung dulu","Press/ganti frame (mid-frame)","Lem ulang assembly"]'::jsonb, '["Mid-frame housing chassis","Frame perimeter adhesive"]'::jsonb, '["Mid-frame","Back cover","Adhesive"]'::jsonb, '["Controlled warm plate","Frame alignment press/jig","B-7000 / OEM die-cut adhesive"]'::jsonb, '["Heat gun","Press/jig","Lem B-7000/frame adhesive"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-90 mnt', 60, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C09-05', 'C09-05', 'C09', 'sro:CrackFault', ARRAY['sro:CrackFault']::TEXT[], 'positive',
        'sro:mechanicalActuation', 'sro:crackedBackCover', 'Cross-Platform', 'Shattered rear glass back cover', 'Back cover pecah / kaca belakang retak', 'Rear housing glass cracked/splintered; may expose internal wireless/NFC coils to moisture/dust.', 'Kaca belakang retak (tanpa pengaruh fungsi), bisa mengganggu wireless/NFC.',
        '["Drop onto hard surface without protective case","Thermal/point stress"]'::jsonb, '["Jatuh","Tekanan"]'::jsonb, '["Remove shattered back glass safely via controlled heat/laser/cutting wire (protect Qi/NFC flex underneath)","Clean old adhesive and transfer OEM NFC/wireless charging coil cleanly","Bond replacement back glass with structural adhesive under clamp jig"]'::jsonb, '["Lepas kaca belakang lama (heat + cut wire)","Pasang kaca belakang baru + lem","Pindah coil NFC/wireless bila menempel"]'::jsonb, '["Rear glass cover","Structural adhesive","Transferred Qi/NFC coil"]'::jsonb, '["Kaca/back cover","Adhesive","Coil NFC (bila perlu)"]'::jsonb, '["Heat plate / back-glass separator","Molybdenum cutting wire","Structural adhesive","Plastic picks"]'::jsonb, '["Heat gun/plate","Cutting wire","Lem","Pick"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-90 mnt', 50, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C10-01', 'C10-01', 'C10', 'sro:FirmwareCorruptionFault', ARRAY['sro:FirmwareCorruptionFault']::TEXT[], 'privative',
        'sro:osBootAndSecurity', 'sro:softwareBootloop', 'Android-Primary', 'Software bootloop following OTA update, root, or mod', 'Bootloop software (setelah update/root/mod)', 'Continuous reboot loop at OEM splash logo while recovery/fastboot remain accessible after software modification.', 'Restart berulang di logo, masuk recovery bisa, sering pasca update/root.',
        '["Corrupted Dalvik/ART cache or mismatched boot/system images","Interrupted OTA flash or incompatible Magisk/mod module"]'::jsonb, '["System partition korup","OTA gagal","Modifikasi/root bentrok","Cache rusak"]'::jsonb, '["Attempt recovery wipe cache / safe-mode removal of offending mod first to preserve data","Warn customer on userdata erasure; flash clean official signed stock firmware via OEM suite (Odin/Fastboot/SP Flash)"]'::jsonb, '["Wipe cache/dalvik","Flash firmware stock penuh","Format data bila perlu (backup dulu)"]'::jsonb, '["OS boot/system partitions","Bootloader firmware"]'::jsonb, '["-"]'::jsonb, '["Service PC + official flashing tool (Odin/Fastboot/Mi Flash/SP Flash)","Certified USB data cable","Signed stock firmware"]'::jsonb, '["PC + tool flashing (Odin/Mi Flash/Fastboot/SP Flash)","Kabel data","Firmware stock"]'::jsonb,
        'high', 'high', 'HIGH', 'GUIDED_DIY', 'LOW', 'CS_HELPDESK_GUIDED', 'L1_BASIC', 'tier_1_triage',
        1, 2, '30-90 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C10-02', 'C10-02', 'C10', 'sro:FRPFault', ARRAY['sro:FRPFault', 'sro:ActivationLockFault']::TEXT[], 'relational',
        'sro:osBootAndSecurity', 'sro:accountLockHold', 'Cross-Platform', 'Forgotten lock screen PIN / Google FRP / Activation Lock (OWNERSHIP GATE)', 'Lupa pola/PIN/akun (FRP lock)', 'Device requests original Google account (FRP) or Apple Activation Lock after factory reset, or user forgot screen unlock PIN.', 'Terkunci akun Google (FRP) setelah reset, atau lupa kunci layar.',
        '["Hard reset executed via recovery without signing out bound cloud account","Forgotten user credential"]'::jsonb, '["Reset tanpa hapus akun","Lupa kredensial"]'::jsonb, '["MANDATORY LEGAL GATE: Verify government ID + proof of purchase (ownership_verified = TRUE) and IMEI clean check (stolen_check_passed = TRUE) BEFORE any intervention","Guide rightful owner through official Google/Apple account password recovery","Route to Authorized Service Center / manufacturer portal if official receipt-backed unlock is required (DIY bypass strictly prohibited)"]'::jsonb, '["GERBANG LEGAL WAJIB: Verifikasi KTP + bukti pembelian sah (ownership_verified = TRUE) & cek status blacklist IMEI (stolen_check_passed = TRUE) sebelum tindakan apapun","Bantu pemilik sah melakukan pemulihan sandi akun resmi Google/Apple terlebih dahulu","Proses pelepasan FRP / Activation Lock hanya melalui jalur resmi / authorized service disertai faktur pembelian (DILARANG bypass ilegal)"]'::jsonb, '["Cloud account binding (FRP / Activation Lock)","Credential keystore partition"]'::jsonb, '["-"]'::jsonb, '["Official OEM account recovery portal","Service PC + verified USB cable","Invoice/IMEI ownership verification log"]'::jsonb, '["PC tool/kombinasi recovery","Kabel data"]'::jsonb,
        'medium', 'high', 'MEDIUM', 'TECHNICIAN_REQUIRED', 'LOW', 'CS_HELPDESK_GUIDED', 'L1_BASIC', 'tier_1_triage',
        1, 2, '20-60 mnt', 30, 'published',
        false, false, false, false,
        true, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C10-03', 'C10-03', 'C10', 'sro:LagFault', ARRAY['sro:LagFault']::TEXT[], 'normative',
        'sro:osBootAndSecurity', 'sro:slowPerformance', 'Cross-Platform', 'Severe UI lag / sluggish software performance', 'HP lemot / lag berat (software)', 'Apps open sluggishly, animations stutter, or background tasks freeze when storage is critically full.', 'Lambat membuka app, animasi patah, storage penuh.',
        '["Userdata storage >90-95% full starving NAND SLC cache & swap","Bloated background bloatware/trackers","Outdated OS build"]'::jsonb, '["Storage hampir penuh","Banyak app background/bloatware","Cache menumpuk","OS lama / butuh update"]'::jsonb, '["Clear redundant app caches and offload media to cloud/PC to restore >=20% free flash space","Disable aggressive background startup apps & uninstall bloatware","Perform backup-verified OS update or clean factory reset"]'::jsonb, '["Bersihkan storage & cache","Nonaktifkan app berlebih","Update OS / factory reset (backup)"]'::jsonb, '["Operating System","Userdata flash allocation"]'::jsonb, '["-"]'::jsonb, '["Built-in OS storage manager"]'::jsonb, '["-"]'::jsonb,
        'low', 'low', 'LOW', 'SELF_SERVICE_OK', 'LOW', 'SELF_SERVICE', 'L1_BASIC', 'tier_1_triage',
        1, 1, '20-60 mnt', 25, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C10-04', 'C10-04', 'C10', 'sro:LagFault', ARRAY['sro:LagFault', 'sro:FirmwareCorruptionFault']::TEXT[], 'normative',
        'sro:osBootAndSecurity', 'sro:appForceClose', 'Cross-Platform', 'Frequent app force-closes or System UI errors', 'Aplikasi sering force close / sistem error', 'Applications crash back to launcher repeatedly or system pop-ups report "App keeps stopping".', 'App menutup sendiri, muncul pesan error sistem.',
        '["Corrupted WebView/runtime libraries or mismatched app update","Bad cached app preferences after major OS upgrade"]'::jsonb, '["Cache/data app korup","Versi app tidak kompatibel","OS bug"]'::jsonb, '["Clear affected app & Android System WebView cache/updates","Reinstall offending app or apply Play Store / OS patch updates","Back up and factory reset if core System UI corruption persists"]'::jsonb, '["Clear cache/data app","Update/reinstall app","Update OS / reset"]'::jsonb, '["Application runtime","OS package cache"]'::jsonb, '["-"]'::jsonb, '["Built-in OS settings / Safe Mode"]'::jsonb, '["-"]'::jsonb,
        'low', 'low', 'LOW', 'SELF_SERVICE_OK', 'LOW', 'SELF_SERVICE', 'L1_BASIC', 'tier_1_triage',
        1, 1, '15-40 mnt', 20, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C10-05', 'C10-05', 'C10', 'sro:MalwareFault', ARRAY['sro:MalwareFault']::TEXT[], 'positive',
        'sro:osBootAndSecurity', 'sro:malwarePopups', 'Android-Primary', 'Adware pop-ups / malicious APK / spyware infection', 'Malware / iklan pop-up / app mencurigakan', 'Full-screen ads appear outside apps, unknown packages silently install, or unexpected battery/data spikes.', 'Iklan muncul terus, app aneh terpasang, baterai/data boros.',
        '["Sideloaded compromised APK","Malicious Accessibility / Device Admin permission grant"]'::jsonb, '["Install APK tidak resmi","Izin berlebihan","Adware/spyware"]'::jsonb, '["Boot into Safe Mode; revoke suspicious Device Admin & Accessibility permissions","Uninstall offending APKs and scan with reputable mobile security utility","Back up essential media only and flash clean stock firmware if persistent system-partition malware exists"]'::jsonb, '["Scan & hapus app mencurigakan","Cabut izin admin/aksesibilitas","Factory reset + flash stock bila parah"]'::jsonb, '["Compromised APK package","OS permission policy"]'::jsonb, '["-"]'::jsonb, '["OS Safe Mode","Verified mobile security scanner","Stock firmware flash tool"]'::jsonb, '["Antivirus mobile","PC tool flashing"]'::jsonb,
        'medium', 'high', 'MEDIUM', 'GUIDED_DIY', 'LOW', 'CS_HELPDESK_GUIDED', 'L1_BASIC', 'tier_1_triage',
        1, 2, '30-90 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C10-06', 'C10-06', 'C10', 'sro:FirmwareCorruptionFault', ARRAY['sro:FirmwareCorruptionFault', 'sro:StorageWearFault']::TEXT[], 'privative',
        'sro:osBootAndSecurity', 'sro:otaUpdateFailed', 'Cross-Platform', 'Failed OTA OS update / stuck in "No Command" recovery', 'Update OS gagal / stuck (no command/recovery)', 'System stalls in "No command", dead-robot recovery screen, or loops rolling back an OTA package.', 'Stuck di ''No command'', gagal pasang update, atau loop update.',
        '["Insufficient free flash headroom during A/B slot update","Corrupted OTA payload or network drop","Underlying storage read/write bad block"]'::jsonb, '["OTA terputus","Storage penuh","Partisi recovery bermasalah"]'::jsonb, '["Inspect recovery error log; sideload full official OTA ZIP via ADB / PC recovery","Flash clean factory firmware via OEM tool (preserving backup policy)","Verify eMMC/UFS health if verification write errors recur"]'::jsonb, '["Masuk recovery, apply update via PC","Flash firmware lengkap","Cek storage"]'::jsonb, '["OS recovery/update partitions","Flash memory"]'::jsonb, '["-"]'::jsonb, '["Service PC + ADB/OEM flasher","Verified USB cable","Signed OTA / stock image"]'::jsonb, '["PC tool flashing","Kabel data","Firmware"]'::jsonb,
        'medium', 'medium', 'MEDIUM', 'GUIDED_DIY', 'LOW', 'CS_HELPDESK_GUIDED', 'L1_BASIC', 'tier_1_triage',
        1, 2, '30-90 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C11-01', 'C11-01', 'C11', 'sro:CorrosionFault', ARRAY['sro:CorrosionFault', 'sro:ShortToGroundFault']::TEXT[], 'positive',
        'sro:coreLogicAndPower', 'sro:liquidExposureActive', 'Cross-Platform', 'Active liquid ingress — device still powered on (LAYER 0.5 HOLD)', 'Kemasukan air - HP masih hidup', 'Device was just exposed to water/liquid and partially functions (glitching touch, muffled audio, foggy camera lens, red LDI).', 'Habis kena air; sebagian fungsi mulai error (touch, mic, kamera berembun).',
        '["Moisture bridging live SMD rails via electrolytic conduction before full short develops"]'::jsonb, '["Cairan masuk via port/celah","Indikator LDI merah","Korosi mulai"]'::jsonb, '["MANDATORY LAYER 0.5 HOLD: Power off immediately, disconnect battery physically, DO NOT plug charger","Disassemble rapidly (<24h critical window); clean mainboard & sub-board in ultrasonic bath + 99% IPA","Dry thoroughly in low-temp incubator, inspect under microscope for green oxide, and replace compromised passive components"]'::jsonb, '["SEGERA matikan, jangan charge","Bongkar, cuci board dengan IPA + ultrasonic","Keringkan & ganti komponen korosi"]'::jsonb, '["Mainboard PCB","Tripped LDI indicator","FPC connectors"]'::jsonb, '["Komponen terkorosi","Konektor","Baterai (bila perlu)"]'::jsonb, '["Ultrasonic PCB cleaner","99% Isopropyl Alcohol (IPA)","Anti-static brush","Stereo microscope","Hot air station"]'::jsonb, '["Ultrasonic cleaner","IPA 99%","Sikat anti-statik","Mikroskop","Hot air"]'::jsonb,
        'high', 'medium', 'IMMEDIATE', 'MASTER_SPECIALIST_ONLY', 'MEDIUM', 'BOARD_DATA_SPECIALIST', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-3 jam', 90, 'published',
        true, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C11-02', 'C11-02', 'C11', 'sro:CorrosionFault', ARRAY['sro:CorrosionFault', 'sro:ShortToGroundFault', 'sro:MissingRailFault']::TEXT[], 'positive',
        'sro:coreLogicAndPower', 'sro:noPower', 'Cross-Platform', 'Active liquid ingress — device dead / no power (LAYER 0.5 HOLD)', 'Kemasukan air - HP mati total', 'Device died immediately or shortly after submersion/spill; completely unresponsive (red LDI tripped).', 'Mati setelah kena air; tidak menyala/charge.',
        '["Electrolytic short on VBAT/PP_VDD_MAIN damaging PMIC, backlight boost, or power rails"]'::jsonb, '["Short akibat cairan","Korosi pada PMIC/jalur power","Baterai terproteksi short"]'::jsonb, '["MANDATORY LAYER 0.5 HOLD: Block ANY charger insertion immediately and disconnect battery","Strip shields, ultrasonic + 99% IPA clean immediately to arrest galvanic corrosion","Test board rails on current-limited DC PSU + thermal camera; rework corroded BGA/PMIC and bridge eaten micro-vias"]'::jsonb, '["Bongkar segera, cuci ultrasonic + IPA","Cari short (DC supply/thermal)","Rework komponen korosi, ganti yang rusak"]'::jsonb, '["Corroded PMIC / IC legs","Shorted rails","PCB vias"]'::jsonb, '["PMIC/IC korosi","Kapasitor","Baterai","Konektor"]'::jsonb, '["Ultrasonic cleaner","99% IPA","Current-limited DC bench PSU","Thermal camera","Microscope","Hot air","Schematics"]'::jsonb, '["Ultrasonic cleaner","IPA 99%","DC power supply","Thermal camera","Mikroskop","Hot air","Skematik"]'::jsonb,
        'critical', 'high', 'IMMEDIATE', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '2-5 jam', 150, 'published',
        true, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C11-03', 'C11-03', 'C11', 'sro:CorrosionFault', ARRAY['sro:CorrosionFault', 'sro:OpenCircuitFault']::TEXT[], 'positive',
        'sro:coreLogicAndPower', 'sro:progressiveSubsytemLoss', 'Cross-Platform', 'Delayed progressive corrosion post liquid exposure', 'Korosi pasca air (gejala muncul kemudian)', 'Days or weeks after an un-cleaned spill, subsystems (touch, SIM, mic, charging) degrade sequentially.', 'Setelah beberapa hari/minggu kena air, fungsi menurun bertahap.',
        '["Un-neutralized mineral/salt residue creeping under BGA chips & FPC pins causing delayed trace dissolution"]'::jsonb, '["Korosi merambat di jalur/kaki IC","Garam/mineral konduktif"]'::jsonb, '["Full teardown and microscopic inspection of all connectors & shield cans","Ultrasonic + 99% IPA decontamination; re-tin tarnished pads, rework oxidized ICs, and restore UV conformal mask"]'::jsonb, '["Bersihkan total korosi (ultrasonic+IPA)","Inspeksi mikroskop, rework kaki IC","Coating ulang bila perlu"]'::jsonb, '["Oxidized FPC pins","Under-IC solder joints","Copper traces"]'::jsonb, '["IC terkorosi","Komponen pasif","Konektor"]'::jsonb, '["Ultrasonic cleaner","99% IPA","Microscope","Hot air","Tacky flux & UV mask"]'::jsonb, '["Ultrasonic","IPA","Mikroskop","Hot air","Flux"]'::jsonb,
        'high', 'medium', 'HIGH', 'TECHNICIAN_REQUIRED', 'MEDIUM', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-3 jam', 90, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C12-01', 'C12-01', 'C12', 'sro:StorageWearFault', ARRAY['sro:StorageWearFault', 'sro:CorruptedBitFault']::TEXT[], 'normative',
        'sro:dataAccess', 'sro:storageReadWriteFailure', 'Android-Primary', 'Corrupted eMMC/UFS storage or excessive bad blocks', 'Storage korup / bad block eMMC-UFS', 'Frequent random freezes, file corruption, write errors during flashing at fixed offsets, or persistent bootloop.', 'Sering hang, file korup, gagal flash di alamat tertentu, bootloop.',
        '["Flash NAND write-erase wear exhaustion (90%+ SLC/MLC life used)","Sudden power-off during write damaging partition/RPMB metadata"]'::jsonb, '["eMMC/UFS aus (wear)","Bad block meluas","Stress termal"]'::jsonb, '["Dump and inspect eMMC/UFS health report (life time A/B, EOL flag) via UFS/eMMC programmer","Attempt partition rewrite / safe recovery only if wear life remains healthy","Replace & program matched eMMC/UFS IC (strictly accounting for SoC cryptographic / RPMB pairing)"]'::jsonb, '["Cek health/CID storage","Repartition/rewrite bila ringan","Ganti & program ulang eMMC/UFS (re-hot, restore boot region)"]'::jsonb, '["eMMC/UFS NAND Flash IC"]'::jsonb, '["eMMC/UFS chip"]'::jsonb, '["eMMC/UFS socket programmer (EasyJTAG / UFI / Medusa)","BGA reball station","Microscope","Firmware tool","Boardview"]'::jsonb, '["eMMC/UFS programmer","Reball station","Mikroskop","Tool flashing","Boardview"]'::jsonb,
        'critical', 'high', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '2-5 jam', 120, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C12-02', 'C12-02', 'C12', 'sro:LagFault', ARRAY['sro:LagFault']::TEXT[], 'normative',
        'sro:dataAccess', 'sro:storageExhausted', 'Cross-Platform', 'Internal storage critically full / OS unable to boot or update', 'Storage penuh tidak bisa diapa-apakan', '0 MB free storage triggers infinite "Storage full" warnings, camera save failures, or bootloop.', 'Penyimpanan penuh, tidak bisa update/foto, lemot.',
        '["Accumulated messenger media, thumbnails, and cached updates exhausting /data space"]'::jsonb, '["Data/cache menumpuk","Media besar","Sistem file fragmentasi"]'::jsonb, '["Clear redundant app caches and extract media to external PC/cloud immediately (before crash loops)","Avoid forced factory reset until user approves data triage/backup"]'::jsonb, '["Bersihkan cache & media","Pindah ke cloud/SD","Factory reset bila perlu"]'::jsonb, '["Userdata partition"]'::jsonb, '["MicroSD (opsi tambah)"]'::jsonb, '["USB data transfer / cloud backup utility"]'::jsonb, '["-"]'::jsonb,
        'low', 'high', 'LOW', 'SELF_SERVICE_OK', 'LOW', 'SELF_SERVICE', 'L1_BASIC', 'tier_1_triage',
        1, 1, '20-40 mnt', 25, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C12-03', 'C12-03', 'C12', 'sro:MissingRailFault', ARRAY['sro:MissingRailFault', 'sro:PadCrateringFault']::TEXT[], 'privative',
        'sro:dataAccess', 'sro:dataInaccessibleDeadDevice', 'Cross-Platform', 'Forensic / critical data recovery from dead board (FBE / Quartet aware)', 'Data recovery dari HP rusak (mati/board mati)', 'Phone is physically wrecked or board-dead, but unbacked personal/business data must be recovered.', 'HP mati/board rusak tapi data penting harus diselamatkan.',
        '["Catastrophic mainboard/PMIC/impact failure leaving intact storage + SoC keys inaccessible cleanly"]'::jsonb, '["Board mati namun chip storage utuh","Layar/charging rusak menghalangi akses"]'::jsonb, '["CRYPTOGRAPHIC PREREQUISITE (FBE / QUARTET): Modern Android FBE & iOS bind hardware decryption keys inside the original SoC (sro:SoC); bare chip-off dump alone returns encrypted ciphertext!","Option 1 (Preferred): Repair donor rails/PMIC minimally on original logic board until temporary ADB/OS data backup completes","Option 2 (Severe PCB damage): Dual transplant matching original SoC + NAND/UFS (plus Cryptographic Quartet on iOS) onto clean donor board, then unlock with verified user PIN"]'::jsonb, '["PRASYARAT KRIPTOGRAFI (FBE / QUARTET): Enkripsi FBE Android modern & iOS mengikat kunci dekripsi ke hardware di dalam SoC asli — dump chip-off UFS/eMMC saja tidak bisa didekripsi tanpa SoC asli!","Prioritas 1: Perbaiki board asli seminimal mungkin (jalur/PMIC/short) agar perangkat bisa boot untuk salin data resmi","Prioritas 2 (PCB patah): Pindahkan pasangan SoC asli + eMMC/UFS (beserta Cryptographic Quartet terkait) ke board donor hidup, lalu masukkan PIN/sandi pengguna"]'::jsonb, '["Original SoC (FBE key fusion)","eMMC/UFS NAND Flash","Donor board"]'::jsonb, '["-"]'::jsonb, '["Stereo microscope","BGA reball station","Dual-board donor swap setup","eMMC/UFS programmer (legacy unencrypted / key dump)","DC power supply"]'::jsonb, '["eMMC/UFS programmer","Reball station","Mikroskop","Board donor","Tool dump"]'::jsonb,
        'critical', 'high', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '2-8 jam', 240, 'published',
        false, false, false, false,
        false, false, true, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C12-04', 'C12-04', 'C12', 'sro:RAMFault', ARRAY['sro:RAMFault', 'sro:ColdJointFault']::TEXT[], 'privative',
        'sro:coreLogicAndPower', 'sro:randomMemoryReboots', 'Cross-Platform', 'PoP RAM fault / random kernel panics and memory reboots', 'RAM error / sering reboot acak (jarang, board-level)', 'Spontaneous reboots under memory pressure, random app crashes, and RAM stress-test failures.', 'Reboot acak, app crash tak beraturan, gagal stress test memori.',
        '["Cold BGA solder balls between Package-on-Package (PoP) DRAM and SoC after drops/heat","Internal LPDDR4/5 cell defect"]'::jsonb, '["Solder LPDDR retak (PoP di atas CPU)","Stress termal","Cacat memori"]'::jsonb, '["Verify software/storage exclusion first","Remove upper PoP RAM safely under temperature-profiled preheater, inspect/bridge pads, reball or swap matched DRAM/SoC assembly (low economic feasibility if CPU fused)"]'::jsonb, '["Reflow PoP / reball CPU+RAM (sangat sulit)","Umumnya ganti board bila tidak ekonomis"]'::jsonb, '["PoP LPDDR RAM chip","SoC top BGA pads"]'::jsonb, '["Paket CPU+LPDDR (PoP)","Board (swap)"]'::jsonb, '["Preheater + BGA reball station","Stereo microscope","PoP BGA stencils","Boardview"]'::jsonb, '["Reball station","Mikroskop","Preheater","Boardview"]'::jsonb,
        'high', 'high', 'HIGH', 'MASTER_SPECIALIST_ONLY', 'HIGH_VARIABLE', 'BOARD_DATA_SPECIALIST', 'L4_MASTER_BOARD_DATA', 'tier_4_board_data',
        4, 5, '2-6 jam', 180, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C13-01', 'C13-01', 'C13', 'sro:BiometricCalibrationFault', ARRAY['sro:BiometricCalibrationFault', 'sro:PairingMismatchFault']::TEXT[], 'relational',
        'sro:biometricAuthentication', 'sro:fingerprintFailure', 'Cross-Platform', 'Capacitive side/rear fingerprint button non-responsive', 'Fingerprint kapasitif (tombol) tidak berfungsi', 'Physical fingerprint power/rear button fails to detect finger touch or throws hardware enrollment error.', 'Sensor sidik jari fisik tidak merespons / error enroll.',
        '["Disconnected or torn narrow fingerprint flex ribbon during past disassembly","Sweat corrosion on side key sensor","OEM cryptographic pairing mismatch (non-paired swap disables TouchID/FP)"]'::jsonb, '["Modul sensor rusak","Flex putus","Sensor di-ganti non-paired (security)","Konektor longgar"]'::jsonb, '["Check OEM pairing lock behavior first (e.g. Touch ID / serialized FP flex)","Clean/reseat FPC connector and inspect for micro-tears","Replace with paired/OEM fingerprint flex and run vendor calibration utility"]'::jsonb, '["Reseat konektor","Ganti modul fingerprint asli/paired","Catatan: banyak HP mengunci sensor non-original"]'::jsonb, '["Capacitive fingerprint sensor flex"]'::jsonb, '["Modul fingerprint","Flex fingerprint"]'::jsonb, '["Precision screwdriver","ESD tweezers","Controlled warm plate","Plastic pick"]'::jsonb, '["Obeng","Pinset","Heat gun","Pick"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 35, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C13-02', 'C13-02', 'C13', 'sro:BiometricCalibrationFault', ARRAY['sro:BiometricCalibrationFault', 'sro:IncompatibilityFault']::TEXT[], 'relational',
        'sro:biometricAuthentication', 'sro:inDisplayFingerprintFailure', 'Cross-Platform', 'Under-display optical/ultrasonic fingerprint calibration failure', 'Fingerprint dalam layar (optik/ultrasonik) gagal', 'In-display fingerprint fails enrollment or rejects prints right after screen replacement or impact.', 'In-display fingerprint lambat/gagal setelah ganti LCD atau benturan.',
        '["Aftermarket LCD/non-OEM OLED panel lacking optical/ultrasonic window transmission","Unperformed optical/ultrasonic calibration post-display swap","Thick privacy tempered glass or damaged FP camera module"]'::jsonb, '["Modul FP under-display rusak","Ganti panel tidak kompatibel/kalibrasi","Tempered glass tebal menghalangi optik","Kalibrasi software"]'::jsonb, '["Verify OEM/compatible OLED display window compatibility and strip thick glass protectors","Run manufacturer Optical/Ultrasonic Calibration Act (with white/black/flesh calibration blocks)","Replace under-display FP sensor module if optical sensor fails calibration"]'::jsonb, '["Pakai panel original & kalibrasi FP","Ganti modul FP under-display","Lepas tempered tebal"]'::jsonb, '["Under-display fingerprint module","Compatible OLED DisplayAssembly"]'::jsonb, '["Modul fingerprint under-display","Panel OLED (kompatibel)"]'::jsonb, '["Precision screwdriver","Heat plate","OEM fingerprint calibration jig & software","Vacuum opener"]'::jsonb, '["Obeng","Heat plate","Tool kalibrasi","Vacuum"]'::jsonb,
        'medium', 'medium', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM_HIGH', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 45, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C13-03', 'C13-03', 'C13', 'sro:BiometricCalibrationFault', ARRAY['sro:BiometricCalibrationFault', 'sro:PairingMismatchFault']::TEXT[], 'relational',
        'sro:biometricAuthentication', 'sro:faceUnlockFailure', 'Cross-Platform', 'Face unlock / TrueDepth Face ID inoperative', 'Face unlock tidak berfungsi', 'Face recognition fails to unlock or triggers "Face ID / Camera unavailable" warning.', 'Tidak mengenali wajah / kamera depan/IR error.',
        '["Damaged front IR camera, Flood Illuminator, or Dot Projector flex","Paired Cryptographic Quartet mismatch after unauthorized flex swap","Corrupted biometric enrollment profile"]'::jsonb, '["Modul kamera depan/IR rusak","Software/enroll","Sensor dot-projector (HP tertentu)"]'::jsonb, '["Clear biometric profile & re-enroll in normal lighting","Note OEM Face ID pairing constraint: inspect flood/dot flexes non-destructively (avoid damaging serialized crystals)","Replace paired assembly via authorized Repair Assistant calibration or program tag-on module"]'::jsonb, '["Re-enroll wajah","Cek/ganti kamera depan / modul IR","Update software"]'::jsonb, '["Front camera / IR Flood / Dot Projector","Biometric enclave link"]'::jsonb, '["Kamera depan/IR","Modul face"]'::jsonb, '["Precision screwdriver","ESD tweezers","OEM Repair Assistant / biometric programmer"]'::jsonb, '["Obeng","Pinset","Tool software"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 2, '20-50 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C14-01', 'C14-01', 'C14', 'sro:ThermalInterfaceFault', ARRAY['sro:ThermalInterfaceFault', 'sro:ShortToGroundFault']::TEXT[], 'positive',
        'sro:thermalManagement', 'sro:abnormalOverheat', 'Cross-Platform', 'Abnormal overheating during light idle usage', 'Overheat saat ringan / panas tidak wajar', 'Chassis runs uncomfortably hot even when idle or browsing lightly, accompanied by rapid battery drop.', 'Panas berlebih walau pemakaian ringan, throttle, baterai cepat habis.',
        '["Runaway background thread / crypto-malware","Mild leaky SMD capacitor or damaged power IC pulling 150-400mA idle leak","Dried thermal interface paste/pad on gaming chassis","Failing high-resistance battery"]'::jsonb, '["Proses background liar/malware","Thermal pad/paste kering (gaming phone)","IC bocor arus","Baterai menua"]'::jsonb, '["Inspect CPU load & thermal monitor in OS first","Verify standby current curve on DC bench PSU + thermal camera","Replace dried thermal pad/paste, remove leaky board SMD/IC, or swap degraded battery"]'::jsonb, '["Cek app & suhu (software)","Ganti thermal pad/paste pada model bercooling","Diagnosa arus idle (board)","Ganti baterai"]'::jsonb, '["Thermal paste / vapor chamber pad","Leaky PMIC/capacitor","Battery"]'::jsonb, '["Thermal pad/paste","Baterai","IC bocor"]'::jsonb, '["Thermal telemetry app","Precision screwdriver","High-conductivity thermal paste/pad","DC bench power supply"]'::jsonb, '["Tool monitor","Obeng","Thermal paste/pad","DC power supply"]'::jsonb,
        'medium', 'low', 'MEDIUM', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-90 mnt', 50, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C14-02', 'C14-02', 'C14', 'sro:ThrottlingFault', ARRAY['sro:ThrottlingFault', 'sro:ThermalInterfaceFault']::TEXT[], 'normative',
        'sro:thermalManagement', 'sro:thermalThrottling', 'Cross-Platform', 'Heavy thermal throttling / severe frame rate drop under heat', 'Throttling berat / performa turun saat panas', 'Gaming FPS or benchmark scores collapse sharply minutes into load despite flagship specs.', 'FPS/skor turun drastis saat suhu naik, padahal spesifikasi tinggi.',
        '["Desiccated thermal paste/graphene pad creating air-gap insulator over SoC","Restrictive insulated gaming cases in high-ambient climate","Conservative OEM thermal throttling kernel table"]'::jsonb, '["Pendinginan tidak optimal (paste kering)","Lingkungan panas","Firmware konservatif"]'::jsonb, '["Apply fresh high-W/mK phase-change thermal pad / paste between SoC shield and vapor chamber","Apply vendor firmware updates and educate user on ambient airflow / charger pass-through mode"]'::jsonb, '["Ganti thermal interface","Update firmware","Edukasi pemakaian (case, suhu)"]'::jsonb, '["Thermal paste / graphene pad / vapor chamber"]'::jsonb, '["Thermal pad/paste"]'::jsonb, '["Precision screwdriver","Phase-change thermal pad / paste","99% IPA cleaner"]'::jsonb, '["Obeng","Thermal paste/pad"]'::jsonb,
        'low', 'low', 'LOW', 'TECHNICIAN_RECOMMENDED', 'MEDIUM', 'WALKIN_HARDWARE', 'L2_HARDWARE_SWAP', 'tier_2_modular',
        2, 3, '30-60 mnt', 40, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    ),
    (
        'KB-C14-03', 'C14-03', 'C14', 'sro:ThrottlingFault', ARRAY['sro:ThrottlingFault', 'sro:ThermalInterfaceFault', 'sro:ColdJointFault']::TEXT[], 'privative',
        'sro:thermalManagement', 'sro:thermalShutdownReboot', 'Cross-Platform', 'Thermal-induced reboot or shutdown under heavy sustained load', 'Mati/restart sendiri saat beban berat (panas)', 'Device shuts off or restarts during prolonged gaming, 4K recording, or fast charging while hot.', 'Shutdown/reboot saat gaming/kamera lama, terutama saat panas.',
        '["Kernel critical thermal trip point reached","Thermally weakened battery voltage sag under load","Heat-triggered cold BGA solder joint open under SoC/PMIC (expansion gap)"]'::jsonb, '["Proteksi termal","Baterai drop saat panas","PMIC/VRM bermasalah","Solder retak terpicu panas"]'::jsonb, '["Replace aging battery and restore thermal interface pads/paste first","Log thermal sensors/panics and verify buck rails under dummy load","If reboots strictly track hot SoC flex/board warp, reball affected BGA SoC/PMIC (do not casually bake)"]'::jsonb, '["Ganti baterai & thermal interface","Diagnosa rail saat beban","Reflow/reball bila solder retak"]'::jsonb, '["Battery cell","Thermal interface pads","SoC/PMIC BGA joints"]'::jsonb, '["Baterai","Thermal pad","CPU/PMIC (reball)"]'::jsonb, '["DC bench power supply","Thermal camera","BGA reball station","Stereo microscope"]'::jsonb, '["DC power supply","Thermal camera","Reball station","Mikroskop"]'::jsonb,
        'high', 'low', 'HIGH', 'TECHNICIAN_REQUIRED', 'HIGH_VARIABLE', 'ADVANCED_MICROSOLDERING', 'L3_MICROSOLDERING', 'tier_3_microsoldering',
        3, 4, '1-3 jam', 120, 'published',
        false, false, false, false,
        false, false, false, '2026-11-15', '2027-05-15'
    )
ON CONFLICT (kb_code) DO UPDATE SET solutions_en = EXCLUDED.solutions_en, tools_en = EXCLUDED.tools_en, service_channel = EXCLUDED.service_channel, km_tech_level = EXCLUDED.km_tech_level;

-- 11.4 Seed km_topology_edge (10 Cross-Fault Topological Relations)
INSERT INTO km_topology_edge (edge_id, from_kb_code, to_kb_code, rel_type, sro_property, acyclic_safe, causal_dir_fixed, desc_en, desc_id) VALUES
    ('TOPO-01', 'KB-C02-02', 'KB-C09-04', 'causes_next_state', 'sro:triggersNextState', true, false, 'Swollen Li-ion pouch cell physically expands and bends/separates the mid-frame and display/back cover housing.', 'Baterai kembung mendorong frame/casing renggang.'),
    ('TOPO-02', 'KB-C11-01', 'KB-C04-02', 'causes_next_state', 'sro:triggersNextState', true, false, 'Active moisture/liquid on live board induces galvanic solder bridges and power-rail short circuits.', 'Cairan memicu short circuit di board.'),
    ('TOPO-03', 'KB-C11-02', 'KB-C04-03', 'causes_next_state', 'sro:triggersNextState', true, false, 'Severe liquid ingress into dead logic board corrodes and destroys primary PMIC power management silicon.', 'Cairan merusak PMIC -> mati total.'),
    ('TOPO-04', 'KB-C04-01', 'KB-C12-01', 'co_occurs_with', 'sro:correlatesWithFault', true, false, 'Hardware bootloops frequently stem from or co-occur with worn/corrupted eMMC or UFS flash storage blocks.', 'Bootloop hardware bisa berakar pada eMMC/UFS rusak.'),
    ('TOPO-05', 'KB-C03-01', 'KB-C02-05', 'co_occurs_with', 'sro:correlatesWithFault', true, false, 'Differential diagnosis: isolate external USB/charging VBUS path failure (C03-01) vs core board no-power (C02-05).', 'No charging vs mati total: bedakan jalur charging vs power.'),
    ('TOPO-06', 'KB-C05-03', 'KB-C05-04', 'shares_component_with', 'sro:sharesComponentWith', true, false, 'Wi-Fi and Bluetooth subsystems co-reside inside a shared RF Combo IC and shared antenna front-end.', 'WiFi & Bluetooth memakai IC combo yang sama.'),
    ('TOPO-07', 'KB-C05-06', 'KB-C03-04', 'shares_component_with', 'sro:sharesComponentWith', true, false, 'NFC induction antenna coil and wireless charging Qi receiver coil are physically laminated on the same rear flex assembly.', 'Coil NFC sering menyatu dengan wireless charging.'),
    ('TOPO-08', 'KB-C01-03', 'KB-C03-01', 'co_occurs_with', 'sro:correlatesWithFault', true, false, 'Touchscreen ghost-touch instability can be induced by noisy unshielded aftermarket chargers or grounded port pins.', 'Ghost touch bisa dipicu charger/port bermasalah.'),
    ('TOPO-09', 'KB-C13-02', 'KB-C01-02', 'depends_on_calibrated_assembly', 'sro:dependsOnComponent', true, false, 'Under-display fingerprint recovery (CalibrationAct) structurally depends on a compatible intact OLED DisplayAssembly, modeled via non-transitive component dependency rather than a cycle in sro:causes+.', 'Sidik jari dalam layar bergantung pada panel OLED kompatibel & kalibrasi optik/ultrasonik (CalibrationAct) yang sah — bukan ketergantungan antar-dokumen yang merusak graf sebab-akibat.'),
    ('TOPO-10', 'KB-C14-03', 'KB-C04-01', 'accelerates_fatigue_to', 'sro:triggersNextState', true, true, 'Causal direction fixed from legacy inversion: sustained heavy thermal stress (KB-C14-03 / ThermalStressEvent) accelerates BGA solder fatigue, triggering ColdJointFault hardware bootloops (KB-C04-01) while keeping sro:causes+ strictly acyclic.', 'Diperbaiki dari arah terbalik lama: siklus panas berlebih (KB-C14-03 / ThermalStressEvent) mempercepat retaknya solder BGA CPU/PMIC yang memicu bootloop hardware (KB-C04-01 / ColdJointFault).')
ON CONFLICT (edge_id) DO UPDATE SET rel_type = EXCLUDED.rel_type, sro_property = EXCLUDED.sro_property, desc_en = EXCLUDED.desc_en;

-- 11.5 Seed km_glossary_term (35 Bilingual SKOS Terms)
INSERT INTO km_glossary_term (term_id, term_en, term_id_label, def_en, def_id, synonyms_id, mapped_sro_iri, term_kind) VALUES
    ('GLOS-01', 'LCD (Liquid Crystal Display)', 'LCD', 'Liquid crystal display panel illuminated by a separate LED backlight assembly.', 'Layar jenis Liquid Crystal Display dengan lampu latar (backlight).', ARRAY['layar', 'display']::TEXT[], 'sro:DisplayAssembly', 'component'),
    ('GLOS-02', 'OLED / AMOLED Display', 'OLED/AMOLED', 'Self-emissive organic pixel panel requiring no separate backlight; susceptible to static UI burn-in.', 'Layar yang tiap pikselnya memancarkan cahaya sendiri; rawan burn-in.', ARRAY['amoled', 'layar oled']::TEXT[], 'sro:DisplayAssembly', 'component'),
    ('GLOS-03', 'Digitizer', 'Digitizer', 'Capacitive touch-sensing layer registering finger coordinates; typically laminated inside OLED modules.', 'Lapisan sentuh (touchscreen) yang membaca jari; sering menyatu dengan panel.', ARRAY['touchscreen', 'panel sentuh', 'layar sentuh']::TEXT[], 'sro:DisplayAssembly', 'component'),
    ('GLOS-04', 'Ghost Touch', 'Ghost touch', 'Spurious autonomous touch registrations occurring without user finger contact.', 'Layar tersentuh sendiri tanpa disentuh.', ARRAY['sentuh hantu', 'loncat sendiri']::TEXT[], 'sro:unresponsiveOrGhostTouch', 'symptom'),
    ('GLOS-05', 'OLED Burn-In / Image Retention', 'Burn-in', 'Permanent luminance decay of static UI elements on organic LED subpixels.', 'Bayangan permanen pada OLED akibat tampilan statis lama.', ARRAY['image retention', 'bayangan layar']::TEXT[], 'sro:oledBurnIn', 'symptom'),
    ('GLOS-06', 'OCA (Optically Clear Adhesive)', 'OCA', 'Solid optically transparent film bonding front cover glass to display panels without air gaps.', 'Optically Clear Adhesive, lem bening perekat kaca ke panel.', ARRAY['lem lcd', 'lem oca']::TEXT[], 'sro:DisplayAssembly', 'material'),
    ('GLOS-07', 'FPC (Flexible Printed Circuit)', 'FPC', 'Ribbon flex cable interconnecting modular assemblies to mainboard sockets.', 'Flexible Printed Circuit, kabel fleksibel penghubung komponen.', ARRAY['fleksibel', 'konektor flex', 'kabel flex']::TEXT[], 'sro:FPCConnector', 'component'),
    ('GLOS-08', 'Board-to-Board Connector / Socket', 'Konektor / soket', 'Precision multi-pin plug/receptacle connecting modular flex ribbons to the logic board.', 'Sambungan pasang-cabut antar modul di board.', ARRAY['soket', 'colokan internal']::TEXT[], 'sro:FPCConnector', 'component'),
    ('GLOS-09', 'Mainboard / Logic Board (PCB)', 'Board / mainboard', 'Multi-layer printed circuit board hosting the SoC, PMIC, memory, and RF subsystems.', 'Papan sirkuit utama (motherboard) tempat chip terpasang.', ARRAY['motherboard', 'papan', 'pcb', 'logic board']::TEXT[], 'sro:CarrierPCB', 'component'),
    ('GLOS-10', 'PMIC (Power Management IC)', 'PMIC', 'Primary power-sequencing IC regulating buck and LDO voltage rails across subsystems.', 'Power Management IC, chip pengatur daya.', ARRAY['ic power', 'manajemen daya']::TEXT[], 'sro:PMIC', 'component'),
    ('GLOS-11', 'SoC / CPU (System on Chip)', 'SoC / CPU', 'Main application processor integrating CPU/GPU cores, memory controller, and hardware keystore.', 'Chip prosesor utama (System on Chip).', ARRAY['prosesor', 'cpu', 'chipset']::TEXT[], 'sro:SoC', 'component'),
    ('GLOS-12', 'BGA (Ball Grid Array)', 'BGA', 'Surface-mount IC package using an underside grid of microscopic solder spheres.', 'Ball Grid Array, kemasan chip dengan bola solder di bawahnya.', ARRAY['bga']::TEXT[], 'sro:BGASolderBall', 'component'),
    ('GLOS-13', 'BGA Reballing', 'Reball', 'Replacing fractured/oxidized underside solder spheres via custom stencil prior to IC reflow.', 'Memasang ulang bola solder chip BGA saat rework.', ARRAY['reballing', 'cetak bola solder']::TEXT[], 'sro:Microsoldering', 'procedure'),
    ('GLOS-14', 'Board-Level Microsoldering', 'Microsoldering', 'Precision SMD/BGA rework, jumper reconstruction, and trace repair performed under stereo microscope.', 'Penyolderan komponen sangat kecil di board (board-level).', ARRAY['mikrosoldering', 'solder mikro', 'board level']::TEXT[], 'sro:Microsoldering', 'procedure'),
    ('GLOS-15', 'eMMC / UFS Internal Flash Storage', 'eMMC / UFS', 'Non-volatile NAND storage package retaining OS firmware and encrypted user partitions.', 'Chip penyimpanan internal (storage) perangkat.', ARRAY['memori internal', 'storage', 'penyimpanan']::TEXT[], 'sro:NANDFlash', 'component'),
    ('GLOS-16', 'Bootloop', 'Bootloop', 'Endless restart cycle stalling before completing OS initialization.', 'Perangkat berulang restart dan gagal masuk sistem.', ARRAY['mati hidup', 'stuck logo', 'gagal booting']::TEXT[], 'sro:intermittentReboot', 'symptom'),
    ('GLOS-17', 'IMEI (International Mobile Equipment Identity)', 'IMEI', 'Unique factory-assigned cellular equipment identifier mapped 0..N per SIM/eSIM slot.', 'Nomor identitas unik perangkat seluler.', ARRAY['imei', 'nomor seri seluler']::TEXT[], 'sro:IMEI', 'identifier'),
    ('GLOS-18', 'FRP (Factory Reset Protection)', 'FRP', 'Anti-theft cryptographic Google account lock triggered after untrusted recovery wipe.', 'Factory Reset Protection, kunci akun setelah reset pabrik.', ARRAY['kunci akun google', 'frp lock']::TEXT[], 'sro:FRPFault', 'fault'),
    ('GLOS-19', 'Baseband Processor / Cellular Modem', 'Baseband / modem', 'Dedicated radio processor managing cellular protocol stacks, SIM auth, and IMEI bindings.', 'Bagian yang menangani sinyal seluler.', ARRAY['modem', 'sinyal seluler']::TEXT[], 'sro:BasebandProcessor', 'component'),
    ('GLOS-20', 'RF PA / Transceiver IC', 'IC PA / RF', 'Radio-frequency power amplifier and transceiver chips handling cellular TX/RX bands.', 'Chip penguat & pemroses sinyal radio.', ARRAY['penguat sinyal', 'rf', 'power amplifier']::TEXT[], 'sro:RFTransceiver', 'component'),
    ('GLOS-21', 'NFC (Near Field Communication)', 'NFC', 'Short-range 13.56 MHz inductive transceiver for contactless payments and transit tags.', 'Near Field Communication untuk pembayaran/tap kartu.', ARRAY['nfc', 'tap to pay']::TEXT[], 'sro:NFCModule', 'component'),
    ('GLOS-22', 'OIS / VCM Camera Actuators', 'OIS / VCM', 'Optical Image Stabilization magnetic suspension and Voice Coil Motor autofocus lens drive.', 'Stabilizer optik & motor fokus kamera.', ARRAY['stabilizer kamera', 'autofokus', 'ois']::TEXT[], 'sro:CameraModule', 'component'),
    ('GLOS-23', 'Inductive Wireless Charging', 'Wireless charging', 'Cable-free Qi/MagSafe power transfer via rear receiver coil.', 'Pengisian nirkabel via koil induksi.', ARRAY['charging nirkabel', 'qi']::TEXT[], 'sro:InductorCoil', 'component'),
    ('GLOS-24', 'Fast Charging Protocols (PD / QC / PPS)', 'Fast charging', 'High-wattage negotiated DC voltage/current profiles (USB-PD, Quick Charge, PPS).', 'Protokol pengisian cepat (mis. PD/QC).', ARRAY['pengisian cepat', 'quick charge']::TEXT[], 'sro:charging', 'function'),
    ('GLOS-25', 'LDI (Liquid Damage Indicator)', 'LDI', 'Moisture-sensitive chemical strip turning permanently red upon liquid contact.', 'Liquid Damage Indicator, stiker penanda terkena cairan.', ARRAY['indikator air', 'stiker air']::TEXT[], 'sro:CustodyBaseline', 'diagnostic'),
    ('GLOS-26', 'Electrolytic Corrosion / Oxidation', 'Korosi', 'Conductive metallic salt/oxide buildup eroding PCB pads and shorting adjacent rails.', 'Karat/oksidasi pada board akibat cairan.', ARRAY['karat', 'oksidasi']::TEXT[], 'sro:Corrosion', 'anomaly'),
    ('GLOS-27', 'ESD (Electrostatic Discharge)', 'ESD', 'High-voltage static discharge capable of destroying gate-oxide CMOS logic during servicing.', 'Electrostatic Discharge, lonjakan listrik statis yang merusak chip.', ARRAY['listrik statis', 'esd']::TEXT[], 'sro:ElectricalSurgeEvent', 'event'),
    ('GLOS-28', 'Thermal Throttling', 'Throttling', 'Automated SoC clock reduction protecting silicon when skin or junction temperature limits trigger.', 'Penurunan performa otomatis saat panas.', ARRAY['turun performa', 'panas throttle']::TEXT[], 'sro:ThrottlingFault', 'fault'),
    ('GLOS-29', 'Thermal Interface Material (Paste / Pad)', 'Thermal paste/pad', 'Thermally conductive compound/pad bridging SoC heat to vapor chambers and mid-frame.', 'Penghantar panas antara chip dan pendingin.', ARRAY['pasta termal', 'thermal pad']::TEXT[], 'sro:ThermalInterfaceMaterial', 'component'),
    ('GLOS-30', 'Battery Swelling (Pouch Gassing)', 'Swelling', 'Dangerous internal gas expansion inside Li-ion cells creating rupture/thermal runaway risk (Layer 0.5 Hold).', 'Baterai menggembung karena gas internal.', ARRAY['baterai kembung', 'menggembung']::TEXT[], 'sro:SwollenCellFault', 'fault'),
    ('GLOS-31', 'SoH (Battery State of Health)', 'SoH', 'Ratio of current usable battery mAh capacity relative to nominal factory rated capacity.', 'State of Health, persentase kesehatan/kapasitas baterai.', ARRAY['kesehatan baterai', 'kapasitas baterai']::TEXT[], 'sro:batteryHealth', 'metric'),
    ('GLOS-32', 'Battery Fuel Gauge / BMS', 'Fuel gauge / BMS', 'Integrated battery protection & coulomb-counting controller tracking pack voltage, SoH, and temp.', 'Pengukur & pengelola status baterai.', ARRAY['bms', 'indikator baterai']::TEXT[], 'sro:BatteryCell', 'component'),
    ('GLOS-33', 'Part Pairing & OEM Calibration', 'Pairing / kalibrasi part', 'Cryptographic/optical synchronization aligning replacement displays, batteries, or biometrics to logic board.', 'Pencocokan komponen baru ke sistem (mis. sidik jari, panel).', ARRAY['kalibrasi', 'pairing komponen']::TEXT[], 'sro:CalibrationAct', 'procedure'),
    ('GLOS-34', 'Firmware Flashing', 'Flashing', 'Writing official signed OS/bootloader images to storage via USB/recovery/EDL protocols.', 'Memasang ulang firmware/sistem via PC.', ARRAY['flash firmware', 'instal ulang sistem']::TEXT[], 'sro:Flashing', 'procedure'),
    ('GLOS-35', 'Precision Clamping Jig / Fixture', 'Jig / fixture', 'Alignment press or motherboard holder securing assemblies during curing or microsoldering.', 'Alat penjepit/cetakan saat servis layar.', ARRAY['jig', 'cetakan']::TEXT[], 'sro:PartReplacement', 'tool')
ON CONFLICT (term_id) DO UPDATE SET term_en = EXCLUDED.term_en, def_en = EXCLUDED.def_en;

-- 11.6 Project All 68 KM Articles Into technical_claim, applicability_scope & claim_review_decision (Zero Drift)
INSERT INTO technical_claim (claim_id, source_rev_id, claim_text, exact_location_ref, linked_symptom_id, linked_fault_id, linked_test_def_id, linked_procedure_id) VALUES
    ('22222222-2222-4222-8222-202611150001'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C01-01] Cracked outer front glass, display & touch normal: Replace outer glass via OCA separator/laminator/autoclave refurbishing when panel value is high', 'KB-C01-01', 'sro:crackedDisplay', 'sro:CrackFault', 'TEST_L1_DISPLAY', 'PROC_OCA_REFURB'),
    ('22222222-2222-4222-8222-202611150002'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C01-02] LCD/OLED lines, blank display, ink bleed, or black spot: Reseat and clean display FPC connector and verify diode-mode readings', 'KB-C01-02', 'sro:noDisplayOutput', 'sro:DisplayPanelFault', 'TEST_L1_DISPLAY', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150003'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C01-03] Touchscreen unresponsive or ghost touch: Test off-charger with certified original charger to eliminate EMI noise', 'KB-C01-03', 'sro:unresponsiveOrGhostTouch', 'sro:TouchDigitizerFault', 'TEST_L1_DISPLAY', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150004'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C01-04] Dead backlight (dim image visible under flashlight): Measure backlight anode/cathode voltage & diode-mode drop at FPC connector', 'KB-C01-04', 'sro:dimBacklightOnly', 'sro:BacklightFault', 'TEST_L1_DISPLAY', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150005'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C01-05] Screen flickering or unstable auto-brightness: Update/flash stock firmware and disable adaptive brightness to isolate SW vs HW', 'KB-C01-05', 'sro:displayFlicker', 'sro:DisplayPanelFault', 'TEST_L1_DISPLAY', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150006'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C01-06] OLED burn-in / permanent image retention: Explain burn-in is permanent physical emitter decay (cannot be software-repaired)', 'KB-C01-06', 'sro:oledBurnIn', 'sro:DisplayPanelFault', 'TEST_L1_DISPLAY', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150007'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C02-01] Rapid battery drain / low State of Health (SoH): Measure battery SoH capacity, cycle count, and idle current draw', 'KB-C02-01', 'sro:rapidBatteryDrain', 'sro:BatteryWearFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150008'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C02-02] Swollen Li-ion battery (SAFETY HAZMAT HOLD): MANDATORY LAYER 0.5 HOLD: Halt device use and block ALL charging/heat guns immediately', 'KB-C02-02', 'sro:swollenEnclosureOrBattery', 'sro:SwollenCellFault', 'TEST_L05_SWELLING', 'PROC_SAFE_BATT_SWAP'),
    ('22222222-2222-4222-8222-202611150009'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C02-03] Unexpected shutdown or reboot under load at 20-40%: Test voltage drop under peak load on DC supply or battery analyzer; replace high-resistance battery', 'KB-C02-03', 'sro:intermittentReboot', 'sro:BatteryWearFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150010'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C02-04] Inaccurate or jumping battery percentage readout: Perform full supervised 0%-100% calibration cycle with certified charger', 'KB-C02-04', 'sro:inaccurateBatteryPercent', 'sro:BatteryWearFault', 'TEST_L1_CHARGING', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150011'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C02-05] Completely dead / no power response: Verify Layer 0.5 safety clearance (no active liquid/swollen battery); connect DC bench PSU with current limit to inspect boot amp draw', 'KB-C02-05', 'sro:noPower', 'sro:MissingRailFault', 'TEST_L3_THERMAL_CAM', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150012'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C02-06] Fast charging inactive (slow trickle charging only): Verify with known-good PD/QC cable + inline USB wattage meter', 'KB-C02-06', 'sro:slowCharging', 'sro:USBPDControllerFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150013'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C03-01] No charging response at all: Inspect and safely clear debris from USB receptacle with non-conductive tool', 'KB-C03-01', 'sro:noCharging', 'sro:ChargingPortFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150014'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C03-02] Loose USB port / intermittent angle-dependent charging: Extract compacted pocket lint cleanly', 'KB-C03-02', 'sro:intermittentCharging', 'sro:ChargingPortFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150015'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C03-03] Excessive overheating around port/battery while charging: Stop charging immediately if hot/odorous; verify genuine adapter & inspect USB pins under microscope', 'KB-C03-03', 'sro:chargingOverheat', 'sro:ChargingPortFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150016'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C03-04] Wireless charging inoperative (wired charging normal): Remove magnetic/metal case and verify pad alignment', 'KB-C03-04', 'sro:noWirelessCharging', 'sro:OpenCircuitFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150017'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C03-05] USB data / PC enumeration failure (charging works): Toggle File Transfer (MTP) mode and test known-good data cable + PC drivers', 'KB-C03-05', 'sro:noUsbDataTransfer', 'sro:ChargingPortFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150018'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C04-01] Hardware bootloop (cyclic logo reboot after impact/liquid/heat): Eliminate software cause via stock recovery / clean flash probe (preserve user data warning)', 'KB-C04-01', 'sro:intermittentReboot', 'sro:ColdJointFault', 'TEST_L3_THERMAL_CAM', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150019'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C04-02] Mainboard rail short circuit (high current draw): Locate shorted rail via Multimeter Diode Mode / continuity check first (NEVER exceed rated rail voltage)', 'KB-C04-02', 'sro:shortedPowerRail', 'sro:ShortToGroundFault', 'TEST_L3_THERMAL_CAM', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150020'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C04-03] Failed PMIC (Power Management IC): Measure PMIC input (VSYS/VBAT) and output buck/LDO rails against schematic sequence', 'KB-C04-03', 'sro:noPower', 'sro:MissingRailFault', 'TEST_L3_THERMAL_CAM', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150021'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C04-04] Broken PCB copper trace or ripped BGA pad: Expose surrounding healthy copper trace under microscope using fiberglass/blade scraper', 'KB-C04-04', 'sro:openBoardLine', 'sro:PadCrateringFault', 'TEST_L3_THERMAL_CAM', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150022'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C04-05] Stuck/hang at boot animation (HW vs SW isolation): Diagnose via recovery logs / fastboot; attempt stock firmware flash with data backup warning', 'KB-C04-05', 'sro:stuckBootLogo', 'sro:StorageWearFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150023'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C04-06] Post-drop multi-subsystem failure / micro-fractured board: Inspect impact corners & sandwich interposer seams under stereo microscope', 'KB-C04-06', 'sro:multiFunctionFailurePostDrop', 'sro:PadCrateringFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150024'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C05-01] No cellular service / searching continuously: Verify active SIM, airplane mode, and carrier blacklist check first', 'KB-C05-01', 'sro:noCellularSignal', 'sro:BasebandFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150025'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C05-02] Weak cellular signal or frequent call drops: Clean chassis RF spring contacts and reseat coaxial RF cable', 'KB-C05-02', 'sro:weakCellularSignal', 'sro:BasebandFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150026'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C05-02b] Null / 00 / invalid IMEI (COMPLIANCE: original IMEI only): LEGAL COMPLIANCE GATE: Verify original device proof; restore ONLY factory-assigned original IMEI(s) across Dual-SIM/eSIM slots (IMEI cloning/spoofing strictly prohibited)', 'KB-C05-02b', 'sro:nullImei', 'sro:IMEICorruptionFault', 'TEST_L3_THERMAL_CAM', 'PROC_IMEI_ORIG_RESTORE'),
    ('22222222-2222-4222-8222-202611150027'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C05-03] Wi-Fi toggle greyed out / fails to enable / MAC null: Inspect antenna coax and test Wi-Fi firmware / persist partition', 'KB-C05-03', 'sro:wifiGreyedOut', 'sro:WifiBluetoothComboFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150028'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C05-04] Bluetooth not pairing or intermittently disconnecting: Reset network settings, clear Bluetooth cache, and test across safe mode', 'KB-C05-04', 'sro:bluetoothFailure', 'sro:WifiBluetoothComboFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150029'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C05-05] GPS fails to lock or location drifts wildly: Remove metal case, clear AGPS cache, and calibrate compass', 'KB-C05-05', 'sro:gpsNoLock', 'sro:GNSSFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150030'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C05-06] NFC tap / card emulation not reading: Verify NFC OS toggle and strip thick/metallic rear covers', 'KB-C05-06', 'sro:nfcReadFailure', 'sro:NFCFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150031'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C06-01] Rear camera black screen or camera app force-close: Clear camera app cache/test safe mode or alternate camera test app', 'KB-C06-01', 'sro:cameraBlackScreen', 'sro:CameraModuleFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150032'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C06-02] Blurry photos / autofocus (VCM) or OIS jitter failure: Inspect external sapphire lens window for haze/cracks', 'KB-C06-02', 'sro:cameraNoFocus', 'sro:CameraModuleFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150033'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C06-03] Permanent spots, purple dots, or lines on photos (CMOS defect): Inspect outer rear glass cover vs inner CMOS; clean outer optics safely', 'KB-C06-03', 'sro:cameraSensorSpots', 'sro:CameraModuleFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150034'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C06-04] Front selfie camera black or failing (rear camera normal): Test in safe mode / clear camera cache', 'KB-C06-04', 'sro:frontCameraFailure', 'sro:CameraModuleFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150035'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C06-05] Condensation / fog inside camera lens housing: Evacuate moisture gently at safe warm temperature and inspect mainboard for LDI/corrosion', 'KB-C06-05', 'sro:cameraFogging', 'sro:CorrosionFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150036'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C07-01] Loudspeaker silent, distorted, crackling, or faint: Brush/vacuum loudspeaker grille & check diaphragm membrane', 'KB-C07-01', 'sro:speakerSilentOrDistorted', 'sro:AudioPathFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150037'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C07-02] Earpiece receiver silent during phone calls: Clean top acoustic mesh with IPA & soft brush', 'KB-C07-02', 'sro:earpieceSilent', 'sro:AudioPathFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150038'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C07-03] Microphone not capturing voice on calls or recordings: Verify OS mic permissions and test primary vs noise-canceling mics separately', 'KB-C07-03', 'sro:micNotCapturing', 'sro:AudioPathFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150039'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C07-04] Total audio loss across all modes (Audio Codec IC fault): Verify codec buck/LDO supplies & diode-mode readings on I2S lines', 'KB-C07-04', 'sro:totalAudioFailure', 'sro:AudioPathFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150040'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C07-05] Headphone jack or USB-C DAC audio stuck / no detection: Clean 3.5mm cavity or test known-good passive/DAC USB-C audio adapter', 'KB-C07-05', 'sro:headsetDetectError', 'sro:AudioPathFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150041'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C08-01] Proximity sensor error (screen stays lit or black during calls): Remove obstructing screen protector and clean upper bezel window', 'KB-C08-01', 'sro:proximityFailure', 'sro:SensorFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150042'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C08-02] Auto-rotate or motion-gaming stuck (accelerometer/gyro fault): Verify autorotate lock toggle & test raw XYZ readout in hardware diagnostics; run calibration', 'KB-C08-02', 'sro:imuRotationFailure', 'sro:SensorFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150043'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C08-03] Compass heading inaccurate or spinning erratically: Remove magnetic cases/mounts and perform figure-8 calibration sweeps', 'KB-C08-03', 'sro:compassInaccurate', 'sro:SensorFault', 'TEST_L1_CHARGING', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150044'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C08-04] Ambient light sensor (auto-brightness) not adjusting: Clean sensor window and reset adaptive brightness learning model', 'KB-C08-04', 'sro:alsFailure', 'sro:SensorFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150045'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C09-01] Power or volume physical buttons stuck, mushy, or auto-pressing: Flush external keycap seam with tiny drop of IPA (powered off)', 'KB-C09-01', 'sro:stuckMechanicalButton', 'sro:MechanicalButtonFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150046'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C09-02] Vibration / haptic Taptic motor completely dead: Verify OS vibration settings & Do Not Disturb mode', 'KB-C09-02', 'sro:noVibration', 'sro:OpenCircuitFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150047'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C09-03] SIM or microSD card not detected due to damaged tray slot: Inspect pins under microscope; gently clean or realign slightly bent contacts', 'KB-C09-03', 'sro:simSlotNotDetected', 'sro:MechanicalButtonFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150048'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C09-04] Bent mid-frame chassis or separating housing gap: MANDATORY CHECK: Inspect for swollen battery cell (KB-C02-02) BEFORE clamping or applying pressure', 'KB-C09-04', 'sro:bentChassis', 'sro:CrackFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150049'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C09-05] Shattered rear glass back cover: Remove shattered back glass safely via controlled heat/laser/cutting wire (protect Qi/NFC flex underneath)', 'KB-C09-05', 'sro:crackedBackCover', 'sro:CrackFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150050'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C10-01] Software bootloop following OTA update, root, or mod: Attempt recovery wipe cache / safe-mode removal of offending mod first to preserve data', 'KB-C10-01', 'sro:softwareBootloop', 'sro:FirmwareCorruptionFault', 'TEST_L1_CHARGING', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150051'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C10-02] Forgotten lock screen PIN / Google FRP / Activation Lock (OWNERSHIP GATE): MANDATORY LEGAL GATE: Verify government ID + proof of purchase (ownership_verified = TRUE) and IMEI clean check (stolen_check_passed = TRUE) BEFORE any intervention', 'KB-C10-02', 'sro:accountLockHold', 'sro:FRPFault', 'TEST_L1_CHARGING', 'PROC_FRP_OFFICIAL_RECOVERY'),
    ('22222222-2222-4222-8222-202611150052'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C10-03] Severe UI lag / sluggish software performance: Clear redundant app caches and offload media to cloud/PC to restore >=20% free flash space', 'KB-C10-03', 'sro:slowPerformance', 'sro:LagFault', 'TEST_L1_CHARGING', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150053'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C10-04] Frequent app force-closes or System UI errors: Clear affected app & Android System WebView cache/updates', 'KB-C10-04', 'sro:appForceClose', 'sro:LagFault', 'TEST_L1_CHARGING', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150054'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C10-05] Adware pop-ups / malicious APK / spyware infection: Boot into Safe Mode; revoke suspicious Device Admin & Accessibility permissions', 'KB-C10-05', 'sro:malwarePopups', 'sro:MalwareFault', 'TEST_L1_CHARGING', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150055'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C10-06] Failed OTA OS update / stuck in "No Command" recovery: Inspect recovery error log; sideload full official OTA ZIP via ADB / PC recovery', 'KB-C10-06', 'sro:otaUpdateFailed', 'sro:FirmwareCorruptionFault', 'TEST_L1_CHARGING', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150056'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C11-01] Active liquid ingress — device still powered on (LAYER 0.5 HOLD): MANDATORY LAYER 0.5 HOLD: Power off immediately, disconnect battery physically, DO NOT plug charger', 'KB-C11-01', 'sro:liquidExposureActive', 'sro:CorrosionFault', 'TEST_L05_LIQUID', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150057'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C11-02] Active liquid ingress — device dead / no power (LAYER 0.5 HOLD): MANDATORY LAYER 0.5 HOLD: Block ANY charger insertion immediately and disconnect battery', 'KB-C11-02', 'sro:noPower', 'sro:CorrosionFault', 'TEST_L05_LIQUID', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150058'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C11-03] Delayed progressive corrosion post liquid exposure: Full teardown and microscopic inspection of all connectors & shield cans', 'KB-C11-03', 'sro:progressiveSubsytemLoss', 'sro:CorrosionFault', 'TEST_L05_LIQUID', 'PROC_MICROSOLDER_REWORK'),
    ('22222222-2222-4222-8222-202611150059'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C12-01] Corrupted eMMC/UFS storage or excessive bad blocks: Dump and inspect eMMC/UFS health report (life time A/B, EOL flag) via UFS/eMMC programmer', 'KB-C12-01', 'sro:storageReadWriteFailure', 'sro:StorageWearFault', 'TEST_L4_UFS_SMART', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150060'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C12-02] Internal storage critically full / OS unable to boot or update: Clear redundant app caches and extract media to external PC/cloud immediately (before crash loops)', 'KB-C12-02', 'sro:storageExhausted', 'sro:LagFault', 'TEST_L4_UFS_SMART', 'PROC_SW_FLASH'),
    ('22222222-2222-4222-8222-202611150061'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C12-03] Forensic / critical data recovery from dead board (FBE / Quartet aware): CRYPTOGRAPHIC PREREQUISITE (FBE / QUARTET): Modern Android FBE & iOS bind hardware decryption keys inside the original SoC (sro:SoC); bare chip-off dump alone returns encrypted ciphertext!', 'KB-C12-03', 'sro:dataInaccessibleDeadDevice', 'sro:MissingRailFault', 'TEST_L4_UFS_SMART', 'PROC_FBE_DONOR_RECOVERY'),
    ('22222222-2222-4222-8222-202611150062'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C12-04] PoP RAM fault / random kernel panics and memory reboots: Verify software/storage exclusion first', 'KB-C12-04', 'sro:randomMemoryReboots', 'sro:RAMFault', 'TEST_L4_UFS_SMART', 'PROC_BGA_CPU_UFS'),
    ('22222222-2222-4222-8222-202611150063'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C13-01] Capacitive side/rear fingerprint button non-responsive: Check OEM pairing lock behavior first (e.g. Touch ID / serialized FP flex)', 'KB-C13-01', 'sro:fingerprintFailure', 'sro:BiometricCalibrationFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150064'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C13-02] Under-display optical/ultrasonic fingerprint calibration failure: Verify OEM/compatible OLED display window compatibility and strip thick glass protectors', 'KB-C13-02', 'sro:inDisplayFingerprintFailure', 'sro:BiometricCalibrationFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150065'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C13-03] Face unlock / TrueDepth Face ID inoperative: Clear biometric profile & re-enroll in normal lighting', 'KB-C13-03', 'sro:faceUnlockFailure', 'sro:BiometricCalibrationFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150066'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C14-01] Abnormal overheating during light idle usage: Inspect CPU load & thermal monitor in OS first', 'KB-C14-01', 'sro:abnormalOverheat', 'sro:ThermalInterfaceFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150067'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C14-02] Heavy thermal throttling / severe frame rate drop under heat: Apply fresh high-W/mK phase-change thermal pad / paste between SoC shield and vapor chamber', 'KB-C14-02', 'sro:thermalThrottling', 'sro:ThrottlingFault', 'TEST_L2_DIODE_MODE', 'PROC_DISPLAY_SWAP'),
    ('22222222-2222-4222-8222-202611150068'::UUID, '11111111-1111-4111-8111-202611150001'::UUID, '[KB-C14-03] Thermal-induced reboot or shutdown under heavy sustained load: Replace aging battery and restore thermal interface pads/paste first', 'KB-C14-03', 'sro:thermalShutdownReboot', 'sro:ThrottlingFault', 'TEST_L3_THERMAL_CAM', 'PROC_MICROSOLDER_REWORK')
ON CONFLICT (claim_id) DO UPDATE SET claim_text = EXCLUDED.claim_text;

INSERT INTO applicability_scope (scope_id, claim_id, device_model_pattern, board_revision, os_family, est_duration_min, required_tools, known_exclusions, unknown_app_explicit) VALUES
    ('33333333-3333-4333-8333-202611150001'::UUID, '22222222-2222-4222-8222-202611150001'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 60, '["OCA/LCD separator","Vacuum laminator + autoclave bubble remover","UV/OCA adhesive","Controlled heat plate","Vacuum pump"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150002'::UUID, '22222222-2222-4222-8222-202611150002'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Precision screwdriver","Heat plate / hot air station","Plastic pick/spudger","Suction/vacuum opener","Clamping jig"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150003'::UUID, '22222222-2222-4222-8222-202611150003'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Precision screwdriver","Heat plate","Hot air rework station (board)","Stereo microscope"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150004'::UUID, '22222222-2222-4222-8222-202611150004'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 60, '["Stereo microscope","Hot air station","DC bench power supply","Digital multimeter (Diode Mode)","Schematics / boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150005'::UUID, '22222222-2222-4222-8222-202611150005'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Firmware flashing tool","Precision screwdriver"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150006'::UUID, '22222222-2222-4222-8222-202611150006'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","Heat plate","Suction/vacuum opener"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150007'::UUID, '22222222-2222-4222-8222-202611150007'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 35, '["Precision screwdriver","Isopropyl alcohol (IPA 99%) / safe heat plate","Plastic prying pick","Battery tester / USB power meter"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150008'::UUID, '22222222-2222-4222-8222-202611150008'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","Isopropyl alcohol (IPA 99%) / adhesive remover","Non-metallic plastic spudger (DO NOT use heat gun!)","Heat-resistant ESD gloves & insulated mat","Hazmat B3 Li-ion containment bin"]'::jsonb, 'Heat gun strictly prohibited on swollen cells; B3 hazmat required', FALSE),
    ('33333333-3333-4333-8333-202611150009'::UUID, '22222222-2222-4222-8222-202611150009'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","IPA / controlled preheater","DC bench power supply (diagnostics)"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150010'::UUID, '22222222-2222-4222-8222-202611150010'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Certified USB charger","OS software calibration / telemetry app"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150011'::UUID, '22222222-2222-4222-8222-202611150011'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 120, '["DC bench power supply (current-limited)","Stereo microscope","Hot air rework station","Thermal imaging camera","Schematics / boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150012'::UUID, '22222222-2222-4222-8222-202611150012'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Precision screwdriver","Hot air station","USB Type-C wattage/protocol tester","Microscope"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150013'::UUID, '22222222-2222-4222-8222-202611150013'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 50, '["Precision screwdriver","Hot air station","Microscope","DC power supply & USB ammeter","Multimeter (Diode Mode)"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150014'::UUID, '22222222-2222-4222-8222-202611150014'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Hot air rework station","Fine-tip soldering iron","Microscope","Non-conductive cleaner brush"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150015'::UUID, '22222222-2222-4222-8222-202611150015'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 50, '["Thermal camera","Hot air station","Current-limited DC power supply","Microscope"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150016'::UUID, '22222222-2222-4222-8222-202611150016'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Precision screwdriver","Hot air station","Microscope","Multimeter"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150017'::UUID, '22222222-2222-4222-8222-202611150017'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Precision screwdriver","Hot air station","Microscope","Multimeter (Diode Mode)","Known-good USB data cable"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150018'::UUID, '22222222-2222-4222-8222-202611150018'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 150, '["BGA reballing station & stencils","Stereo microscope","DC bench power supply","Schematics / boardview","UART/panic analyzer"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150019'::UUID, '22222222-2222-4222-8222-202611150019'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 90, '["Current-limited DC bench power supply (voltage-capped)","Thermal imaging camera","Stereo microscope","Hot air station","Multimeter (Diode Mode)"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150020'::UUID, '22222222-2222-4222-8222-202611150020'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 120, '["Stereo microscope","Hot air & BGA reball kit","DC power supply","Multimeter","Schematics / boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150021'::UUID, '22222222-2222-4222-8222-202611150021'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 120, '["Stereo microscope","0.02mm enameled jumper wire","UV curable solder mask & UV lamp","Fine soldering iron / hot air","Boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150022'::UUID, '22222222-2222-4222-8222-202611150022'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 90, '["Firmware flashing suite","eMMC/UFS socket programmer","Stereo microscope","Hot air station"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150023'::UUID, '22222222-2222-4222-8222-202611150023'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 120, '["Stereo microscope","Board preheater / hot air","Micro-soldering iron","Schematics / boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150024'::UUID, '22222222-2222-4222-8222-202611150024'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 90, '["QCN / baseband diagnostic tool","Stereo microscope","Hot air station","Multimeter (Diode Mode)","Boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150025'::UUID, '22222222-2222-4222-8222-202611150025'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","Microscope","Multimeter","Carrier diagnostic app"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150026'::UUID, '22222222-2222-4222-8222-202611150026'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 60, '["Authorized QCN / EFS repair box","Verified USB data cable","OEM flashing suite"]'::jsonb, 'Only original factory IMEI restoration permitted', FALSE),
    ('33333333-3333-4333-8333-202611150027'::UUID, '22222222-2222-4222-8222-202611150027'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 75, '["Stereo microscope","Hot air rework station","Firmware diagnostic tools","Schematics / boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150028'::UUID, '22222222-2222-4222-8222-202611150028'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["OS network diagnostics","Stereo microscope","Hot air station"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150029'::UUID, '22222222-2222-4222-8222-202611150029'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","GNSS satellite diagnostic app","Microscope"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150030'::UUID, '22222222-2222-4222-8222-202611150030'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Precision screwdriver","Hot air station","Microscope","Multimeter"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150031'::UUID, '22222222-2222-4222-8222-202611150031'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 35, '["Precision screwdriver","ESD tweezers","Plastic pick","Stereo microscope (board check)"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150032'::UUID, '22222222-2222-4222-8222-202611150032'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Precision screwdriver","ESD tweezers","Air blower","Lens cleaning kit"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150033'::UUID, '22222222-2222-4222-8222-202611150033'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Precision screwdriver","Filtered air blower","Cleanroom swabs"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150034'::UUID, '22222222-2222-4222-8222-202611150034'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Precision screwdriver","ESD tweezers","Plastic pick"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150035'::UUID, '22222222-2222-4222-8222-202611150035'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 35, '["Precision screwdriver","Controlled warm plate (low heat)","Camera bezel adhesive/gasket","Replacement bezel glass"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150036'::UUID, '22222222-2222-4222-8222-202611150036'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 35, '["Precision screwdriver","Fine brush / Rodico putty","Hot air (board)","Microscope (board)"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150037'::UUID, '22222222-2222-4222-8222-202611150037'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Precision screwdriver","Cleaning brush + IPA","Microscope (board)"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150038'::UUID, '22222222-2222-4222-8222-202611150038'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","Brush","Hot air station","Stereo microscope"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150039'::UUID, '22222222-2222-4222-8222-202611150039'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 90, '["Stereo microscope","Hot air rework","DC bench power supply","Schematics / boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150040'::UUID, '22222222-2222-4222-8222-202611150040'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 35, '["Precision screwdriver","Contact cleaner","Hot air station","Microscope"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150041'::UUID, '22222222-2222-4222-8222-202611150041'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Precision screwdriver","Engineering mode / calibration utility"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150042'::UUID, '22222222-2222-4222-8222-202611150042'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Sensor diagnostic / calibration utility","Stereo microscope","Hot air rework"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150043'::UUID, '22222222-2222-4222-8222-202611150043'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 15, '["Maps / compass calibration software"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150044'::UUID, '22222222-2222-4222-8222-202611150044'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 25, '["Precision screwdriver","Diagnostic sensor lux app"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150045'::UUID, '22222222-2222-4222-8222-202611150045'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 35, '["Precision screwdriver","Controlled heat gun (frame back cover only)","Tweezers","Plastic pick"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150046'::UUID, '22222222-2222-4222-8222-202611150046'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Precision screwdriver","ESD tweezers","Hot air (board)"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150047'::UUID, '22222222-2222-4222-8222-202611150047'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Hot air station","Stereo microscope","Micro-soldering iron","Tweezers"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150048'::UUID, '22222222-2222-4222-8222-202611150048'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 60, '["Controlled warm plate","Frame alignment press/jig","B-7000 / OEM die-cut adhesive"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150049'::UUID, '22222222-2222-4222-8222-202611150049'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 50, '["Heat plate / back-glass separator","Molybdenum cutting wire","Structural adhesive","Plastic picks"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150050'::UUID, '22222222-2222-4222-8222-202611150050'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Android-Primary', 45, '["Service PC + official flashing tool (Odin/Fastboot/Mi Flash/SP Flash)","Certified USB data cable","Signed stock firmware"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150051'::UUID, '22222222-2222-4222-8222-202611150051'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 30, '["Official OEM account recovery portal","Service PC + verified USB cable","Invoice/IMEI ownership verification log"]'::jsonb, 'Requires ownership_verified & stolen_check_passed', FALSE),
    ('33333333-3333-4333-8333-202611150052'::UUID, '22222222-2222-4222-8222-202611150052'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 25, '["Built-in OS storage manager"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150053'::UUID, '22222222-2222-4222-8222-202611150053'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 20, '["Built-in OS settings / Safe Mode"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150054'::UUID, '22222222-2222-4222-8222-202611150054'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Android-Primary', 40, '["OS Safe Mode","Verified mobile security scanner","Stock firmware flash tool"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150055'::UUID, '22222222-2222-4222-8222-202611150055'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Service PC + ADB/OEM flasher","Verified USB cable","Signed OTA / stock image"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150056'::UUID, '22222222-2222-4222-8222-202611150056'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 90, '["Ultrasonic PCB cleaner","99% Isopropyl Alcohol (IPA)","Anti-static brush","Stereo microscope","Hot air station"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150057'::UUID, '22222222-2222-4222-8222-202611150057'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 150, '["Ultrasonic cleaner","99% IPA","Current-limited DC bench PSU","Thermal camera","Microscope","Hot air","Schematics"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150058'::UUID, '22222222-2222-4222-8222-202611150058'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 90, '["Ultrasonic cleaner","99% IPA","Microscope","Hot air","Tacky flux & UV mask"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150059'::UUID, '22222222-2222-4222-8222-202611150059'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Android-Primary', 120, '["eMMC/UFS socket programmer (EasyJTAG / UFI / Medusa)","BGA reball station","Microscope","Firmware tool","Boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150060'::UUID, '22222222-2222-4222-8222-202611150060'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 25, '["USB data transfer / cloud backup utility"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150061'::UUID, '22222222-2222-4222-8222-202611150061'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 240, '["Stereo microscope","BGA reball station","Dual-board donor swap setup","eMMC/UFS programmer (legacy unencrypted / key dump)","DC power supply"]'::jsonb, 'FBE decryption requires intact SoC hardware keys', FALSE),
    ('33333333-3333-4333-8333-202611150062'::UUID, '22222222-2222-4222-8222-202611150062'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 180, '["Preheater + BGA reball station","Stereo microscope","PoP BGA stencils","Boardview"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150063'::UUID, '22222222-2222-4222-8222-202611150063'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 35, '["Precision screwdriver","ESD tweezers","Controlled warm plate","Plastic pick"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150064'::UUID, '22222222-2222-4222-8222-202611150064'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 45, '["Precision screwdriver","Heat plate","OEM fingerprint calibration jig & software","Vacuum opener"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150065'::UUID, '22222222-2222-4222-8222-202611150065'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","ESD tweezers","OEM Repair Assistant / biometric programmer"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150066'::UUID, '22222222-2222-4222-8222-202611150066'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 50, '["Thermal telemetry app","Precision screwdriver","High-conductivity thermal paste/pad","DC bench power supply"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150067'::UUID, '22222222-2222-4222-8222-202611150067'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 40, '["Precision screwdriver","Phase-change thermal pad / paste","99% IPA cleaner"]'::jsonb, 'None', FALSE),
    ('33333333-3333-4333-8333-202611150068'::UUID, '22222222-2222-4222-8222-202611150068'::UUID, 'Smartphone (*)', 'Universal / Multi-Rev', 'Cross-Platform', 120, '["DC bench power supply","Thermal camera","BGA reball station","Stereo microscope"]'::jsonb, 'None', FALSE)
ON CONFLICT (scope_id) DO UPDATE SET os_family = EXCLUDED.os_family, est_duration_min = EXCLUDED.est_duration_min, required_tools = EXCLUDED.required_tools;

INSERT INTO claim_review_decision (review_id, claim_id, reviewer_agent, review_status, review_notes) VALUES
    ('44444444-4444-4444-8444-202611150001'::UUID, '22222222-2222-4222-8222-202611150001'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150002'::UUID, '22222222-2222-4222-8222-202611150002'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150003'::UUID, '22222222-2222-4222-8222-202611150003'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150004'::UUID, '22222222-2222-4222-8222-202611150004'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150005'::UUID, '22222222-2222-4222-8222-202611150005'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150006'::UUID, '22222222-2222-4222-8222-202611150006'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150007'::UUID, '22222222-2222-4222-8222-202611150007'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150008'::UUID, '22222222-2222-4222-8222-202611150008'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150009'::UUID, '22222222-2222-4222-8222-202611150009'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150010'::UUID, '22222222-2222-4222-8222-202611150010'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150011'::UUID, '22222222-2222-4222-8222-202611150011'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150012'::UUID, '22222222-2222-4222-8222-202611150012'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150013'::UUID, '22222222-2222-4222-8222-202611150013'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150014'::UUID, '22222222-2222-4222-8222-202611150014'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150015'::UUID, '22222222-2222-4222-8222-202611150015'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150016'::UUID, '22222222-2222-4222-8222-202611150016'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150017'::UUID, '22222222-2222-4222-8222-202611150017'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150018'::UUID, '22222222-2222-4222-8222-202611150018'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150019'::UUID, '22222222-2222-4222-8222-202611150019'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150020'::UUID, '22222222-2222-4222-8222-202611150020'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150021'::UUID, '22222222-2222-4222-8222-202611150021'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150022'::UUID, '22222222-2222-4222-8222-202611150022'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150023'::UUID, '22222222-2222-4222-8222-202611150023'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150024'::UUID, '22222222-2222-4222-8222-202611150024'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150025'::UUID, '22222222-2222-4222-8222-202611150025'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150026'::UUID, '22222222-2222-4222-8222-202611150026'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150027'::UUID, '22222222-2222-4222-8222-202611150027'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150028'::UUID, '22222222-2222-4222-8222-202611150028'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150029'::UUID, '22222222-2222-4222-8222-202611150029'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150030'::UUID, '22222222-2222-4222-8222-202611150030'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150031'::UUID, '22222222-2222-4222-8222-202611150031'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150032'::UUID, '22222222-2222-4222-8222-202611150032'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150033'::UUID, '22222222-2222-4222-8222-202611150033'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150034'::UUID, '22222222-2222-4222-8222-202611150034'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150035'::UUID, '22222222-2222-4222-8222-202611150035'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150036'::UUID, '22222222-2222-4222-8222-202611150036'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150037'::UUID, '22222222-2222-4222-8222-202611150037'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150038'::UUID, '22222222-2222-4222-8222-202611150038'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150039'::UUID, '22222222-2222-4222-8222-202611150039'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150040'::UUID, '22222222-2222-4222-8222-202611150040'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150041'::UUID, '22222222-2222-4222-8222-202611150041'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150042'::UUID, '22222222-2222-4222-8222-202611150042'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150043'::UUID, '22222222-2222-4222-8222-202611150043'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150044'::UUID, '22222222-2222-4222-8222-202611150044'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150045'::UUID, '22222222-2222-4222-8222-202611150045'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150046'::UUID, '22222222-2222-4222-8222-202611150046'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150047'::UUID, '22222222-2222-4222-8222-202611150047'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150048'::UUID, '22222222-2222-4222-8222-202611150048'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150049'::UUID, '22222222-2222-4222-8222-202611150049'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150050'::UUID, '22222222-2222-4222-8222-202611150050'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150051'::UUID, '22222222-2222-4222-8222-202611150051'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150052'::UUID, '22222222-2222-4222-8222-202611150052'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150053'::UUID, '22222222-2222-4222-8222-202611150053'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150054'::UUID, '22222222-2222-4222-8222-202611150054'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150055'::UUID, '22222222-2222-4222-8222-202611150055'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150056'::UUID, '22222222-2222-4222-8222-202611150056'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150057'::UUID, '22222222-2222-4222-8222-202611150057'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150058'::UUID, '22222222-2222-4222-8222-202611150058'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150059'::UUID, '22222222-2222-4222-8222-202611150059'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150060'::UUID, '22222222-2222-4222-8222-202611150060'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150061'::UUID, '22222222-2222-4222-8222-202611150061'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150062'::UUID, '22222222-2222-4222-8222-202611150062'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150063'::UUID, '22222222-2222-4222-8222-202611150063'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150064'::UUID, '22222222-2222-4222-8222-202611150064'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150065'::UUID, '22222222-2222-4222-8222-202611150065'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150066'::UUID, '22222222-2222-4222-8222-202611150066'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150067'::UUID, '22222222-2222-4222-8222-202611150067'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis'),
    ('44444444-4444-4444-8444-202611150068'::UUID, '22222222-2222-4222-8222-202611150068'::UUID, 'SRO_Council_v2.1.0', 'approved_for_shop_use', 'Seeded & safety-vetted against SRO v2.1.0 Chairman synthesis')
ON CONFLICT (review_id) DO NOTHING;

-- =============================================================================
-- 12. KM COMPLIANCE TRIGGER GATES & ANALYTICAL OPERATIONAL VIEWS (v2.1.0)
-- =============================================================================

CREATE OR REPLACE FUNCTION fn_enforce_km_compliance_on_issue()
RETURNS TRIGGER AS $$
DECLARE
    v_owner_ok BOOLEAN := FALSE;
    v_stolen_ok BOOLEAN := FALSE;
BEGIN
    IF NEW.kb_code = 'KB-C02-02' AND NEW.is_resolved = TRUE AND NEW.b3_hazmat_disposal_logged = FALSE THEN
        RAISE EXCEPTION 'COMPLIANCE HOLD (KB-C02-02): Swollen Li-ion resolution requires b3_hazmat_disposal_logged = TRUE.'
            USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.kb_code = 'KB-C05-02b' AND NEW.is_resolved = TRUE AND NEW.original_imei_verified = FALSE THEN
        RAISE EXCEPTION 'LEGAL HOLD (KB-C05-02b): IMEI restoration blocked until original_imei_verified = TRUE (no IMEI cloning/spoofing).'
            USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.kb_code = 'KB-C10-02' AND NEW.is_resolved = TRUE THEN
        SELECT ownership_verified, stolen_check_passed
          INTO v_owner_ok, v_stolen_ok
          FROM sro_ops.consent_gate
         WHERE ticket_id = NEW.ticket_id;

        IF NOT COALESCE(v_owner_ok, FALSE) OR NOT COALESCE(v_stolen_ok, FALSE) THEN
            RAISE EXCEPTION 'LEGAL HOLD (KB-C10-02): FRP/Activation Lock resolution blocked without consent_gate ownership_verified AND stolen_check_passed.'
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_km_compliance_on_issue ON service_issue;
CREATE TRIGGER trg_enforce_km_compliance_on_issue
BEFORE INSERT OR UPDATE OF is_resolved, kb_code, b3_hazmat_disposal_logged, original_imei_verified ON service_issue
FOR EACH ROW EXECUTE FUNCTION fn_enforce_km_compliance_on_issue();

CREATE OR REPLACE VIEW vw_km_operational_routing AS
SELECT
    k.kb_code,
    c.category_code,
    c.name_en AS category_name_en,
    k.title_en,
    k.title_id,
    k.fault_modality,
    k.os_family_scope,
    k.severity,
    k.data_risk,
    k.urgency,
    k.diy_level,
    k.service_channel,
    k.km_tech_level,
    k.repair_tier,
    k.difficulty_1_to_5,
    k.est_duration_min,
    k.safety_hold_required,
    k.heat_gun_prohibited,
    k.b3_hazmat_required,
    k.ownership_verification_req,
    k.original_imei_only,
    k.requires_soc_key_binding
FROM sro_ops.km_knowledge_article k
JOIN sro_ops.km_fault_category c ON c.category_code = k.category_code
ORDER BY c.sort_order, k.kb_code;

CREATE OR REPLACE VIEW vw_claim_case_feedback_audit AS
SELECT
    cr.case_id,
    cr.ticket_id,
    cr.confirmed_fault_id,
    cr.is_clean_attribution,
    tc.claim_id,
    tc.exact_location_ref AS kb_code,
    crd.review_id,
    crd.review_status,
    crd.reviewer_agent,
    crd.reviewed_at
FROM sro_ops.case_reference cr
LEFT JOIN sro_ops.technical_claim tc ON tc.claim_id = cr.source_claim_id
LEFT JOIN sro_ops.claim_review_decision crd
  ON (cr.feedback_review_id IS NOT NULL AND crd.review_id = cr.feedback_review_id)
  OR (cr.feedback_review_id IS NULL AND cr.source_claim_id IS NOT NULL AND crd.claim_id = cr.source_claim_id);

CREATE OR REPLACE VIEW vw_km_compliance_sla_audit AS
SELECT
    k.kb_code,
    k.title_en,
    k.last_reviewed_date,
    k.next_review_date,
    (k.next_review_date - CURRENT_DATE) AS days_until_review_due,
    tc.claim_id,
    crd.review_status
FROM sro_ops.km_knowledge_article k
JOIN sro_ops.technical_claim tc ON tc.exact_location_ref = k.kb_code
JOIN sro_ops.claim_review_decision crd ON crd.claim_id = tc.claim_id
ORDER BY k.next_review_date ASC, k.kb_code;

