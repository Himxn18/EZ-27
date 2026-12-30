-- Phase 9: Composite and descending performance indexes for paginated queries and lateral joins

CREATE INDEX IF NOT EXISTS ix_registrations_registered_at_desc
  ON registrations (registered_at DESC);

CREATE INDEX IF NOT EXISTS ix_registrations_test_reg_at
  ON registrations (is_test, registered_at DESC);

CREATE INDEX IF NOT EXISTS ix_payments_reg_created_desc
  ON payments (registration_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_audit_logs_reg_created_desc
  ON audit_logs (registration_id, created_at DESC)
  WHERE registration_id IS NOT NULL;
