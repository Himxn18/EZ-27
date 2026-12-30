-- Phase 11: Single-use QR invalidation timestamp, payment app tracking, and normalized UTR index

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS qr_invalidated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_app VARCHAR(40);

CREATE INDEX IF NOT EXISTS ix_payments_utr_trimmed
  ON payments (UPPER(TRIM(upi_transaction_id)))
  WHERE upi_transaction_id IS NOT NULL;
