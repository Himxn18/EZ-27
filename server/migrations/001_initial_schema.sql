-- Esplendidez 2027 - Initial PostgreSQL Schema
-- Safe to run once via schema_migrations tracker

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SEQUENCE IF NOT EXISTS hall_ticket_seq START 1;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone_number VARCHAR(20) NOT NULL,
  college_name VARCHAR(160) NOT NULL,
  course VARCHAR(160) NOT NULL DEFAULT '',
  state VARCHAR(100) NOT NULL DEFAULT '',
  city VARCHAR(100) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS ix_users_phone ON users (phone_number);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  event_name VARCHAR(140) NOT NULL UNIQUE,
  event_description TEXT NOT NULL DEFAULT '',
  event_category VARCHAR(60) NOT NULL DEFAULT 'General',
  registration_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (registration_fee >= 0),
  group_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (group_fee >= 0),
  per_member BOOLEAN NOT NULL DEFAULT FALSE,
  registration_type VARCHAR(20) NOT NULL DEFAULT 'individual' CHECK (registration_type IN ('individual', 'team')),
  min_team_size INTEGER NOT NULL DEFAULT 1 CHECK (min_team_size >= 1),
  maximum_team_size INTEGER NOT NULL DEFAULT 1 CHECK (maximum_team_size >= min_team_size AND maximum_team_size <= 30),
  registration_status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (registration_status IN ('OPEN', 'CLOSED')),
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_events_category ON events (event_category);
CREATE INDEX IF NOT EXISTS ix_events_status ON events (registration_status);

CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_name VARCHAR(120) NOT NULL,
  team_leader_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  member_name VARCHAR(120) NOT NULL,
  member_role VARCHAR(40) NOT NULL DEFAULT 'MEMBER',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_team_members_team_user
  ON team_members (team_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  username VARCHAR(80) UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(40) NOT NULL CHECK (role IN ('SUPER_ADMIN', 'PAYMENT_VERIFIER', 'REGISTRATION_MANAGER')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_admins_email_lower ON admins (LOWER(email));

CREATE TABLE IF NOT EXISTS registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number VARCHAR(32) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  registration_status VARCHAR(32) NOT NULL DEFAULT 'PENDING_PAYMENT'
    CHECK (registration_status IN ('PENDING_PAYMENT', 'PENDING_VERIFICATION', 'CONFIRMED', 'REJECTED', 'CANCELLED')),
  payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING'
    CHECK (payment_status IN ('PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED', 'REFUNDED')),
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  hall_ticket_number VARCHAR(32) UNIQUE,
  hall_ticket_path VARCHAR(500),
  access_token_hash VARCHAR(128) NOT NULL,
  is_test BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_registrations_reg_number ON registrations (registration_number);
CREATE INDEX IF NOT EXISTS ix_registrations_reg_status ON registrations (registration_status);
CREATE INDEX IF NOT EXISTS ix_registrations_pay_status ON registrations (payment_status);
CREATE INDEX IF NOT EXISTS ix_registrations_event_id ON registrations (event_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_registrations_active_user_event
  ON registrations (user_id, event_id)
  WHERE registration_status NOT IN ('CANCELLED', 'REJECTED');

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES registrations(id) ON DELETE RESTRICT,
  payment_reference VARCHAR(64) NOT NULL UNIQUE,
  upi_transaction_id VARCHAR(64),
  expected_amount NUMERIC(10, 2) NOT NULL CHECK (expected_amount >= 0),
  submitted_amount NUMERIC(10, 2) CHECK (submitted_amount IS NULL OR submitted_amount >= 0),
  payment_method VARCHAR(40) NOT NULL DEFAULT 'DYNAMIC_UPI_QR',
  payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING'
    CHECK (payment_status IN ('PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED', 'REFUNDED')),
  upi_uri TEXT,
  transaction_date DATE,
  submitted_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_payments_reference ON payments (payment_reference);
CREATE INDEX IF NOT EXISTS ix_payments_utr ON payments (upi_transaction_id);
CREATE INDEX IF NOT EXISTS ix_payments_status ON payments (payment_status);
CREATE INDEX IF NOT EXISTS ix_payments_reg_id ON payments (registration_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_active_utr
  ON payments (upi_transaction_id)
  WHERE upi_transaction_id IS NOT NULL AND payment_status IN ('SUBMITTED', 'VERIFIED');

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_one_verified_per_reg
  ON payments (registration_id)
  WHERE payment_status = 'VERIFIED';

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_one_open_per_reg
  ON payments (registration_id)
  WHERE payment_status IN ('PENDING', 'SUBMITTED');

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  registration_id UUID REFERENCES registrations(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  old_value JSONB,
  new_value JSONB,
  ip_address VARCHAR(64),
  idempotency_key VARCHAR(128) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs (action);
CREATE INDEX IF NOT EXISTS ix_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS ix_audit_logs_created_at ON audit_logs (created_at DESC);
