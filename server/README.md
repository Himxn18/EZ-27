# Esplendidez 2027 — Backend Server (`Node.js + Express + PostgreSQL`)

Modular ESM API server powering participant & team registration, dynamic NPCI UPI QR generation with 5-minute session expiry, manual bank-reconciled payment verification (`SELECT ... FOR UPDATE`), `pdfkit` PDF hall ticket generation, idempotent SMTP / Resend email notifications, and RBAC organiser administration.

## Setup & Commands

```bash
cd server
npm install
cp .env.example .env
# Fill DATABASE_URL, JWT_SECRET (32+ chars), PAYEE_UPI_ID, PAYEE_NAME, SMTP/Resend creds, and SEED_ADMIN_*
npm run db:init     # Runs PostgreSQL SQL migrations + seeds 25 events & initial SUPER_ADMIN
npm test            # Runs all automated unit/integration tests cleanly offline
npm start           # Starts production HTTP API on PORT (default 8787)
```

### Database Migration & Seed Scripts

- `npm run db:migrate` — applies sequential SQL migrations in `migrations/` (`001_initial_schema.sql` .. `005_performance_indexes.sql`) tracked in `schema_migrations`.
- `npm run db:seed` — idempotently upserts the 24 fest events + Event 29 (`TEST-01`) with category `event_code`s and seeds the initial `SUPER_ADMIN` account (if no matching admin exists).
- `npm run db:init` — runs both `db:migrate` and `db:seed`.

## Security & Concurrency Guarantees

- **Zero trusted client pricing:** Event fee calculation happens exclusively on the server inside PostgreSQL transactions using `events`.
- **Dynamic UPI QR without external gateways:** Every unpaid registration generates a registration-bound `upi://pay` URI (`am`, `pa`, `pn`, `tr`, `tn`) valid for 5 minutes (`expires_at`).
- **Two-step verification separation:** Submitting a 12-digit UTR sets `payments.payment_status = 'SUBMITTED'` and `registrations.registration_status = 'PENDING_VERIFICATION'` — never confirming or issuing PDF hall tickets automatically.
- **Database uniqueness + row locking:**
  - Partial unique index `uq_payments_active_utr` rejects duplicate active/verified UTRs across registrations.
  - Partial unique index `uq_registrations_active_user_event` + advisory transaction locks prevent duplicate active event registrations.
  - Partial unique index `uq_payments_one_verified_per_reg` + `SELECT ... FOR UPDATE` locks prevent simultaneous double-approvals by concurrent admins.
- **Idempotent emails outside DB transactions:** Emails (`welcome`, `utr_submitted`, `hall_ticket` with attached PDF, `payment_rejected`, organiser alerts) claim unique `audit_logs.idempotency_key` slots after transaction commit with automatic retry backoff and graceful fallback logging.

## Role-Based Admin Access (`admins.role`)

| Role | Dashboard & CSV | Manage Events | Verify / Reject / Refund Payments | Resend Tickets | Delete Regs & Cleanup | Manage Admins |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `SUPER_ADMIN` | Yes | Yes | Yes | Yes | Yes | Yes |
| `PAYMENT_VERIFIER` | Yes | No | Yes | Yes | No | No |
| `REGISTRATION_MANAGER` | Yes | Yes | No | Yes | No | No |

## Production Notes

- **Render / Railway:** Configure root directory `server/`, start command `npm run db:migrate && npm start`, and health check `/api/health`. Notice [railway.json](./railway.json) and root `render.yaml` are pre-configured.
- **TLS / Origins:** Always configure exact production origins in `SITE_URL` and `ALLOWED_ORIGINS` (comma-separated).
- **Secrets:** Never commit `server/.env`. Rotate `DATABASE_URL`, `JWT_SECRET`, `SMTP_PASS`, and `SEED_ADMIN_PASSWORD` prior to go-live.
- **PDF Tickets on Ephemeral Disks:** `ticketService` caches generated PDFs in `HALL_TICKET_DIR` and automatically rebuilds any missing PDF deterministically from PostgreSQL data on demand.
- **PostgreSQL Backups:** Schedule daily logical dumps with `pg_dump "$DATABASE_URL" -Fc -f "ez27-$(date +%F).dump"` in addition to Neon branch snapshots / Supabase automated backups.
