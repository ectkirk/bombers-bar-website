-- Bombers Bar database schema
-- PostgreSQL 14+
-- All tables live in the "bb" schema.

CREATE SCHEMA IF NOT EXISTS bb;

-- Users (EVE Online characters who have logged in)
CREATE TABLE bb.users (
  id SERIAL PRIMARY KEY,
  character_id BIGINT UNIQUE NOT NULL,
  character_name TEXT NOT NULL,
  corporation_id BIGINT,
  corporation_name TEXT,
  alliance_id BIGINT,
  alliance_name TEXT,
  first_login TIMESTAMP,
  last_login TIMESTAMP,
  login_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Admin tokens (refresh tokens for service accounts)
CREATE TABLE bb.admin_tokens (
  key TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Fleet commanders
CREATE TABLE bb.fleet_commanders (
  id SERIAL PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active',
  rank TEXT NOT NULL,
  main_character_id BIGINT NOT NULL,
  main_character_name TEXT NOT NULL,
  bb_corp_alt_id BIGINT,
  bb_corp_alt_name TEXT,
  additional_alts JSONB,
  notes TEXT,
  access_level TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Ban list (characters, corporations, alliances)
CREATE TABLE bb.ban_list (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  esi_id BIGINT,
  type TEXT NOT NULL,
  bb_banned BOOLEAN DEFAULT FALSE,
  xup_banned BOOLEAN DEFAULT FALSE,
  hk_banned BOOLEAN DEFAULT FALSE,
  banned_by TEXT,
  reason TEXT,
  ban_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Doctrines (ship fittings)
CREATE TABLE bb.doctrines (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  ship_type_id BIGINT NOT NULL,
  ship_name TEXT NOT NULL,
  ship_group_id BIGINT,
  ship_group_name TEXT,
  high_slots INTEGER,
  mid_slots INTEGER,
  low_slots INTEGER,
  rig_slots INTEGER,
  subsystem_slots INTEGER,
  launcher_hardpoints INTEGER,
  turret_hardpoints INTEGER,
  cargo_capacity NUMERIC,
  high_slot_modules JSONB,
  mid_slot_modules JSONB,
  low_slot_modules JSONB,
  rig_modules JSONB,
  subsystem_modules JSONB,
  drone_bay JSONB,
  cargo_items JSONB,
  notes TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  display_order INTEGER,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by BIGINT,
  updated_by BIGINT
);

-- Fleet types (categories of fleets)
CREATE TABLE bb.fleet_types (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  display_order INTEGER,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by TEXT,
  updated_by TEXT
);

-- Junction table: fleet types to doctrines
CREATE TABLE bb.fleet_type_doctrines (
  id SERIAL PRIMARY KEY,
  fleet_type_id INTEGER NOT NULL REFERENCES bb.fleet_types(id),
  doctrine_id INTEGER NOT NULL REFERENCES bb.doctrines(id),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (fleet_type_id, doctrine_id)
);

-- Fleets (scheduled and historical)
CREATE TABLE bb.fleets (
  id SERIAL PRIMARY KEY,
  scheduled_at TIMESTAMP NOT NULL,
  timezone TEXT,
  duration_minutes INTEGER,
  fleet_type_id INTEGER REFERENCES bb.fleet_types(id),
  fc_id INTEGER REFERENCES bb.fleet_commanders(id),
  title TEXT,
  description TEXT,
  staging_system TEXT,
  comms_channel TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  actual_start_time TIMESTAMP,
  actual_end_time TIMESTAMP,
  participant_count INTEGER,
  imminent_notified_at TIMESTAMP,
  started_notified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by TEXT,
  updated_by TEXT
);

-- Fleet participants
CREATE TABLE bb.fleet_participants (
  id SERIAL PRIMARY KEY,
  fleet_id INTEGER NOT NULL REFERENCES bb.fleets(id),
  character_id TEXT NOT NULL,
  character_name TEXT NOT NULL,
  role TEXT,
  added_at TIMESTAMP DEFAULT NOW(),
  added_by TEXT
);

-- Fleet kills
CREATE TABLE bb.fleet_kills (
  id SERIAL PRIMARY KEY,
  fleet_id INTEGER NOT NULL REFERENCES bb.fleets(id),
  killmail_id TEXT NOT NULL,
  zkill_url TEXT NOT NULL,
  killmail_hash TEXT,
  hunter_id INTEGER REFERENCES bb.fleet_participants(id),
  drop_number INTEGER NOT NULL,
  zkb_location_id INTEGER,
  zkb_total_value NUMERIC,
  zkb_fitted_value NUMERIC,
  zkb_dropped_value NUMERIC,
  zkb_destroyed_value NUMERIC,
  kill_time TIMESTAMP,
  solar_system_id INTEGER,
  victim_character_id TEXT,
  victim_character_name TEXT,
  victim_corporation_id INTEGER,
  victim_corporation_name TEXT,
  victim_alliance_id INTEGER,
  victim_alliance_name TEXT,
  victim_ship_type_id INTEGER,
  victim_ship_name TEXT,
  dropped_items JSONB,
  enriched_at TIMESTAMP,
  enrichment_error TEXT,
  added_at TIMESTAMP DEFAULT NOW(),
  added_by TEXT,
  updated_at TIMESTAMP DEFAULT NOW(),
  updated_by TEXT
);

-- Wallet journal (corporation wallet entries)
CREATE TABLE bb.wallet_journal (
  id BIGINT NOT NULL,
  division INTEGER NOT NULL,
  amount NUMERIC,
  balance NUMERIC,
  context_id BIGINT,
  context_id_type TEXT,
  context_id_name TEXT,
  date TIMESTAMP NOT NULL,
  description TEXT,
  first_party_id BIGINT,
  first_party_name TEXT,
  reason TEXT,
  ref_type TEXT,
  second_party_id BIGINT,
  second_party_name TEXT,
  tax NUMERIC,
  tax_receiver_id BIGINT,
  tax_receiver_name TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (id, division)
);

-- SRP ship types (payout configuration per ship)
CREATE TABLE bb.srp_ship_types (
  id SERIAL PRIMARY KEY,
  type_id BIGINT NOT NULL,
  type_name TEXT NOT NULL,
  group_id BIGINT NOT NULL,
  group_name TEXT NOT NULL,
  base_payout BIGINT NOT NULL,
  polarized_payout BIGINT,
  fc_discretion BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by BIGINT,
  updated_by BIGINT
);

-- SRP requests (loss claims)
CREATE TABLE bb.srp_requests (
  id SERIAL PRIMARY KEY,
  character_id BIGINT NOT NULL,
  character_name TEXT NOT NULL,
  corporation_id BIGINT,
  corporation_name TEXT,
  alliance_id BIGINT,
  alliance_name TEXT,
  killmail_id BIGINT,
  killmail_hash TEXT NOT NULL,
  killmail_time TIMESTAMP NOT NULL,
  ship_type_id INTEGER,
  ship_name TEXT,
  is_polarized BOOLEAN DEFAULT FALSE,
  fc_name TEXT,
  fleet_description TEXT,
  solar_system_id INTEGER,
  solar_system_name TEXT,
  hunter_donations BIGINT,
  base_payout_amount BIGINT NOT NULL,
  final_payout_amount BIGINT NOT NULL,
  payout_adjusted BOOLEAN DEFAULT FALSE,
  adjustment_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  requires_fc_approval BOOLEAN DEFAULT FALSE,
  denial_reason TEXT,
  processed_by_character_id BIGINT,
  processed_by_character_name TEXT,
  processed_at TIMESTAMP,
  payment_journal_id BIGINT,
  payment_amount BIGINT,
  paid_at TIMESTAMP,
  mail_id BIGINT,
  mail_subject TEXT,
  mail_body TEXT,
  validation_warnings TEXT[],
  admin_notes TEXT,
  submitted_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  proximity_data JSONB
);

-- Pending mail sends (outbound mail queue)
CREATE TABLE bb.pending_mail_sends (
  id SERIAL PRIMARY KEY,
  mail_type TEXT NOT NULL,
  recipient_character_id BIGINT NOT NULL,
  payload JSONB NOT NULL,
  retry_after TIMESTAMP NOT NULL,
  attempts INTEGER DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Processed mails (inbound mail log)
CREATE TABLE bb.processed_mails (
  mail_id BIGINT PRIMARY KEY,
  processed_at TIMESTAMP DEFAULT NOW(),
  srp_request_id INTEGER REFERENCES bb.srp_requests(id),
  error_message TEXT,
  from_character_id BIGINT,
  subject TEXT,
  mail_timestamp TIMESTAMP,
  mail_header JSONB,
  mail_body TEXT,
  status TEXT,
  sender_name TEXT
);

-- Documents (knowledge base / resources)
CREATE TABLE bb.documents (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  content TEXT,
  is_private BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  updated_by TEXT,
  deleted_at TIMESTAMP
);
