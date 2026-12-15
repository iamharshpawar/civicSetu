-- CivicSetu PostgreSQL Schema
-- Stores tickets, SHA-256 ledger entries, human review queue, and SLA rules

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  hash TEXT NOT NULL,
  summary TEXT NOT NULL,
  original_text TEXT NOT NULL,
  department TEXT NOT NULL,
  officer TEXT NOT NULL,
  ward TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  corroborations INT NOT NULL DEFAULT 1,
  sla_total_sec INT NOT NULL DEFAULT 43200,
  orig_sla INT,
  level INT NOT NULL DEFAULT 0,
  breaches INT NOT NULL DEFAULT 0,
  created_at_epoch BIGINT NOT NULL,
  resolved_at_epoch BIGINT,
  assigned_at_epoch BIGINT,
  res_at_epoch BIGINT,
  escalated BOOLEAN NOT NULL DEFAULT FALSE,
  accepted BOOLEAN NOT NULL DEFAULT FALSE,
  started BOOLEAN NOT NULL DEFAULT FALSE,
  strikes INT NOT NULL DEFAULT 0,
  reopens INT NOT NULL DEFAULT 0,
  score INT,
  note TEXT,
  res_notes TEXT,
  before_label TEXT,
  after_label TEXT,
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  proofs JSONB NOT NULL DEFAULT '[]'::jsonb,
  res_proof JSONB,
  res_proofs JSONB,
  res_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  gps JSONB,
  ext_req JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id SERIAL PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  time_label TEXT NOT NULL,
  event TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'emerald',
  hash TEXT,
  ts BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS review_queue (
  id SERIAL PRIMARY KEY,
  text TEXT NOT NULL,
  why TEXT NOT NULL,
  time_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sla_rules (
  priority TEXT PRIMARY KEY,
  hours INT NOT NULL
);

INSERT INTO sla_rules (priority, hours) VALUES
  ('Critical', 4),
  ('High', 12),
  ('Medium', 24)
ON CONFLICT (priority) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_ward ON tickets(ward);
CREATE INDEX IF NOT EXISTS idx_ledger_ts ON ledger_entries(ts DESC);
