-- Phase 5: Dynamic UPI QR session tracking (5-minute timer support)

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS qr_generated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_payments_expires_at ON payments (expires_at);
