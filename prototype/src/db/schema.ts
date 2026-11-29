export const SQLITE_DDL = `
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  tier TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  branch_ids_json TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  linked_customer_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS policies (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  ktp_last4 TEXT,
  anonymized INTEGER NOT NULL DEFAULT 0,
  b2b_org TEXT
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  imei1 TEXT NOT NULL,
  imei2 TEXT,
  serial_number TEXT NOT NULL,
  color TEXT NOT NULL,
  storage_gb INTEGER NOT NULL,
  market_value_idr INTEGER NOT NULL,
  kemenperin_registered INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  channel TEXT NOT NULL,
  priority TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sla_paused INTEGER NOT NULL DEFAULT 0,
  sla_elapsed_minutes INTEGER NOT NULL DEFAULT 0,
  assigned_tech_id TEXT NOT NULL,
  prior_ticket_id TEXT,
  is_warranty_claim INTEGER NOT NULL DEFAULT 0,
  customer_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  custody_json TEXT NOT NULL,
  consent_json TEXT NOT NULL,
  safety_json TEXT NOT NULL,
  triage_json TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  issues_json TEXT NOT NULL,
  qa_signoff_json TEXT,
  pos_invoice_id TEXT,
  handover_otp TEXT,
  handover_completed_at TEXT,
  archived_at TEXT,
  archive_reason TEXT
);

CREATE TABLE IF NOT EXISTS quotations (
  ticket_id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL,
  options_json TEXT NOT NULL,
  selected_option_id TEXT,
  approved_via TEXT,
  approved_at TEXT,
  pre_approved_ceiling_idr INTEGER,
  diagnostic_fee_idr INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quality_checks (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  issue_id TEXT NOT NULL,
  check_key TEXT NOT NULL,
  label_en TEXT NOT NULL,
  label_id TEXT NOT NULL,
  intake_baseline TEXT NOT NULL,
  qa_outcome TEXT NOT NULL,
  block_reason TEXT,
  invalidated_by_action_id TEXT
);

CREATE TABLE IF NOT EXISTS stock_skus (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  compatible_models_json TEXT NOT NULL,
  part_grade TEXT NOT NULL,
  unit_cost_idr INTEGER NOT NULL,
  retail_price_idr INTEGER NOT NULL,
  on_hand_json TEXT NOT NULL,
  reserved_json TEXT NOT NULL,
  reorder_point INTEGER NOT NULL,
  supplier_id TEXT NOT NULL,
  archived_at TEXT,
  archive_reason TEXT
);

CREATE TABLE IF NOT EXISTS part_instances (
  id TEXT PRIMARY KEY,
  sku_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  serial_code TEXT NOT NULL,
  part_grade TEXT NOT NULL,
  status TEXT NOT NULL,
  assigned_ticket_id TEXT,
  pairing_required INTEGER NOT NULL DEFAULT 0,
  paired_ok INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  type TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  part_instance_id TEXT,
  branch_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  ticket_id TEXT,
  notes TEXT NOT NULL,
  cost_idr INTEGER
);

CREATE TABLE IF NOT EXISTS stock_reservations (
  id TEXT PRIMARY KEY,
  sku_id TEXT NOT NULL,
  part_instance_id TEXT,
  branch_id TEXT NOT NULL,
  ticket_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS stock_opnames (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  system_qty INTEGER NOT NULL,
  counted_qty INTEGER NOT NULL,
  variance_qty INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL,
  submitted_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  lead_time_days INTEGER NOT NULL,
  defect_rate_pct REAL NOT NULL,
  rating REAL NOT NULL,
  archived_at TEXT,
  archive_reason TEXT
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  total_cost_idr INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  deposit_paid_idr INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS vendor_rmas (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  part_instance_id TEXT,
  ticket_id TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS donor_boards (
  id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  condition_note TEXT NOT NULL,
  ic_cross_map_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS test_jigs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  compatible_models_json TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  use_count INTEGER NOT NULL,
  max_uses INTEGER NOT NULL,
  retired INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS kb_claims (
  id TEXT PRIMARY KEY,
  kb_id TEXT NOT NULL,
  claim_text_en TEXT NOT NULL,
  claim_text_id TEXT NOT NULL,
  evidence_count INTEGER NOT NULL,
  positive_votes INTEGER NOT NULL,
  total_votes INTEGER NOT NULL,
  wilson_score REAL NOT NULL,
  source_ticket_id TEXT,
  approval_status TEXT DEFAULT 'approved'
);

CREATE TABLE IF NOT EXISTS channel_orders (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  reference_code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  linked_ticket_id TEXT,
  meta_json TEXT NOT NULL,
  archived_at TEXT,
  archive_reason TEXT
);

CREATE TABLE IF NOT EXISTS notification_outbox (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  recipient TEXT NOT NULL,
  message TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS offline_sync_queue (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  status TEXT NOT NULL,
  conflict_reason TEXT,
  payload_json TEXT
);

CREATE TABLE IF NOT EXISTS pos_invoices (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  items_json TEXT NOT NULL,
  total_idr INTEGER NOT NULL,
  payments_json TEXT NOT NULL,
  paid_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shift_cashups (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL,
  cashier_role TEXT NOT NULL,
  expected_cash_idr INTEGER NOT NULL,
  counted_cash_idr INTEGER NOT NULL,
  variance_idr INTEGER NOT NULL,
  notes TEXT NOT NULL,
  closed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  timestamp TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  title TEXT NOT NULL,
  requested_by_role TEXT NOT NULL,
  requested_by_name TEXT NOT NULL,
  approver_roles_json TEXT NOT NULL,
  status TEXT NOT NULL,
  amount_idr INTEGER,
  notes TEXT NOT NULL,
  decision_reason TEXT,
  decided_by TEXT,
  decided_at TEXT,
  created_at TEXT NOT NULL
);
`;

export const SQLITE_TABLE_NAMES = [
  'branches',
  'users',
  'sessions',
  'policies',
  'customers',
  'devices',
  'tickets',
  'quotations',
  'quality_checks',
  'stock_skus',
  'part_instances',
  'stock_movements',
  'stock_reservations',
  'stock_opnames',
  'suppliers',
  'purchase_orders',
  'vendor_rmas',
  'donor_boards',
  'test_jigs',
  'kb_claims',
  'channel_orders',
  'notification_outbox',
  'offline_sync_queue',
  'pos_invoices',
  'shift_cashups',
  'audit_logs',
  'approval_requests',
] as const;
