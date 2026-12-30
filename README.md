# ESPLENDIDEZ 2027 — Fest Registration & Management Platform

Complete full-stack registration, Dynamic UPI QR checkout, manual bank-reconciled payment verification, PDF Hall Ticket, email notification, and organiser dashboard platform for **ESPLENDIDEZ '27** (Department of Engineering & Technology, USTM · 21–23 Jan, 2027).

---

## 1. Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, Three.js, Lucide React
- **Backend:** Node.js (`>=24.0.0`, ESM), Express, `pg` (`node-postgres`), Zod, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`
- **Database:** PostgreSQL (Neon / Supabase PostgreSQL with strict TLS verification)
- **Payments:** Built-in NPCI-compliant Dynamic UPI QR generation (`qrcode`) + 5-minute session timer + 12-digit UTR verification workflow
- **Tickets & Email:** `pdfkit` PDF Hall Tickets + `nodemailer` (Gmail SMTP) / Resend HTTPS API with idempotent retry delivery

---

## 2. Project Architecture

```text
esplendidez27/
├── index.html                  # App root & fonts
├── vite.config.js              # Dev proxy (/api -> http://localhost:8787)
├── vercel.json                 # Production SPA rewrites & asset cache headers
├── render.yaml                 # Production Render Blueprint for Node backend
├── .env.example                # Frontend VITE_API_URL template
├── scripts/dev.mjs             # Concurrent local dev launcher (server + Vite)
├── src/
│   ├── App.jsx                 # Public fest site, 24 event modals & updates
│   ├── Register.jsx            # Registration wizard, review step, 5-min UPI QR & UTR UI
│   ├── HallTicket.jsx          # Interactive flip E-Pass, QR zoom & PDF download/print
│   ├── Admin.jsx               # Secure RBAC Organiser Dashboard (KPIs, pagination, verify/reject)
│   ├── Hero.jsx / Preloader.jsx / Motifs.jsx / Footerstage.jsx / ThemeToggle.jsx
└── server/
    ├── index.js                # Bootstrap, graceful SIGTERM/SIGINT shutdown & HTTP server
    ├── package.json            # Backend dependencies & db:* / test scripts
    ├── railway.json            # Railway deploy configuration
    ├── .env.example            # Backend environment template
    ├── migrations/             # Sequential SQL migrations (001 .. 005)
    ├── scripts/                # Operational DB CLI: initDb.js, migrate.js, seed.js
    ├── src/
    │   ├── app.js              # Express setup, Helmet CSP/CORP, CORS & route mounting
    │   ├── config/             # env.js validation & eventsCatalog.js (25 seeded events + codes)
    │   ├── db/                 # pool.js (TLS + query_timeout + withTransaction), migrate.js, seed.js
    │   ├── middleware/         # JWT + participant token auth/RBAC & rateLimit.js
    │   ├── repositories/       # Parameterized PostgreSQL queries & FOR UPDATE locks
    │   ├── routes/             # healthRoutes, eventRoutes, registrationRoutes, paymentRoutes, admin*Routes
    │   ├── schemas/            # Zod input normalization & control-char sanitization
    │   ├── services/           # registrationService, paymentService, verificationService, ticketService, emailService, dashboardService
    │   └── utils/              # AppError & security helpers (bcrypt, JWT, sha256, CSV escaping)
    └── tests/                  # Automated test suite (phase3..phase9.test.js)
```

---

## 3. PostgreSQL Relational Schema (`server/migrations/`)

1. **`users`** — Participant profiles (`id UUID`, `full_name`, `email` unique + lowercase index, `phone_number`, `college_name`, `course`, `state`, `city`).
2. **`events`** — Authoritative event pricing & team rules (`id`, unique `event_code` e.g. `SPORTS-01` / `TECH-01`, `registration_fee`, `group_fee`, `per_member`, `min_team_size`, `maximum_team_size`, `registration_status`).
3. **`teams` & `team_members`** — Multi-player squad records linked to leader (`user_id`) and members (`LEADER` / `MEMBER` roles) with partial unique index `uq_team_members_team_user`.
4. **`registrations`** — Participant/event enrollment (`registration_number`, `registration_status` `'PENDING_PAYMENT' | 'PENDING_VERIFICATION' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED'`, `payment_status`, server-computed `total_amount`, `hall_ticket_number`, `access_token_hash`, `is_test`), protected by `uq_registrations_active_user_event`.
5. **`payments`** — Payment obligations & QR sessions (`payment_reference`, `upi_transaction_id` / UTR, `expected_amount`, `submitted_amount`, `upi_uri`, `qr_generated_at`, `expires_at`, `submitted_at`, `verified_by`, `rejection_reason`), guarded by:
   - `uq_payments_active_utr`: unique UTR among `SUBMITTED` / `VERIFIED` rows
   - `uq_payments_one_verified_per_reg`: at most one `VERIFIED` payment per registration
   - `uq_payments_one_open_per_reg`: at most one open `PENDING` / `SUBMITTED` attempt per registration
6. **`admins`** — Organiser accounts (`email`, `username`, `password_hash`, `role`: `SUPER_ADMIN` | `PAYMENT_VERIFIER` | `REGISTRATION_MANAGER`, `is_active`).
7. **`revoked_tokens`** — JWT `jti` revocation table supporting immediate admin logout.
8. **`audit_logs`** — Immutable timeline + `idempotency_key` deduplication for approvals, rejections, emails, event updates, and CSV exports.

---

## 4. Event Catalog & Codes

| Category | Codes & Events |
| :--- | :--- |
| **Sports** | `SPORTS-01` Futsal, `SPORTS-02` Tug of War, `SPORTS-03` Badminton, `SPORTS-04` Volleyball, `SPORTS-05` Arm Wrestling, `SPORTS-06` Power Lifting, `SPORTS-07` Chess |
| **Esports** | `ESPORTS-01` BGMI (Free), `ESPORTS-02` Mobile Legends (Free), `ESPORTS-03` RC24 (Free), `ESPORTS-04` FIFA, `ESPORTS-05` E - Football |
| **Technical** | `TECH-01` Coding Competition, `TECH-02` Build-o-mania, `TECH-03` Ideathon, `TECH-04` Circuit Building, `TECH-05` Robotics (Free) |
| **Literary** | `LIT-01` Debate, `LIT-02` Quiz |
| **Cultural** | `CULT-01` Dance Competition, `CULT-02` Singing Competition, `CULT-03` Fashion Show, `CULT-04` Cosplay, `CULT-05` Golden Night |
| **Testing** | `TEST-01` Test Payment (₹1) (tagged `is_test = true`, accessible at `/?test=1`) |

---

## 5. REST API Reference

### Health & Events
- `GET /api/health` — Database health check (`SELECT 1`).
- `GET /api/events` — List all events and fees.
- `GET /api/events/:id` — Fetch single event by numeric ID (`13`) or `event_code` (`TECH-01`).

### Registration & Dynamic UPI Payments (Participant Bearer Token Required Except Create)
- `POST /api/registrations` *(alias: `/api/register`)* — Create individual or team registration; returns `registration_number`, `access_token`, server-calculated `total_amount`, and initial payment record. Free (`₹0`) events confirm immediately with a Hall Ticket number.
- `GET /api/registrations/:id` *(alias: `/api/reg/:id`)* — Fetch registration, team, and payment details.
- `POST /api/payments/generate-qr` *(alias: `/api/registrations/:id/generate-qr`)* — Generate or reuse active 5-minute NPCI `upi://pay` QR (`qr_data_url`, `expires_at`, `ttl_seconds`). Automatically refreshes expired attempts.
- `POST /api/payments/submit-utr` *(alias: `/api/registrations/:id/submit-payment`)* — Submit 12-digit numeric UTR and transaction date; moves payment to `SUBMITTED` and registration to `PENDING_VERIFICATION`.
- `GET /api/payments/:id/status` — Inspect current payment status & TTL.
- `GET /api/registrations/:id/ticket` *(alias: `/api/reg/:id/receipt`)* — Download verified `pdfkit` PDF Hall Ticket (`409` before confirmation).
- `GET /api/registrations/:id/qr` *(alias: `/api/reg/:id/qr`)* — Fetch Hall Ticket verification QR payload.

### Organiser Authentication & Admin Panel (JWT Bearer + Role Permissions)
- `POST /api/admin/login` — Authenticate with email or username + password.
- `POST /api/admin/logout` — Revoke current JWT `jti` immediately.
- `GET /api/admin/me` — Return active admin profile & permission list.
- `GET /api/admin/dashboard` — KPI summary cards, event-wise revenue stats, and pending UTR review queue.
- `GET /api/admin/registrations` — Paginated search & filters (`search`, `event_id`, `event_code`, `payment_status`, `registration_status`, `scope`, `date_from`, `date_to`, `page`, `limit`).
- `GET /api/admin/registrations/:id` — Registration profile + full `audit_timeline`.
- `GET /api/admin/registrations/export` *(alias: `/api/admin/csv`)* — Filter-aware CSV download with Excel formula neutralization.
- `GET /api/admin/payments` — Filterable payments table.
- `POST /api/admin/payments/:id/approve` *(alias: `/api/admin/review`)* — Transaction-locked (`FOR UPDATE`) approval supporting `Idempotency-Key`, allocating `EZ27-R00001` Hall Ticket number & queuing PDF email.
- `POST /api/admin/payments/:id/reject` — Save rejection reason & reopen registration for fresh QR retry without duplicate entries.
- `POST /api/admin/payments/:id/refund` *(alias: `/api/admin/refund`)* — Mark verified payment refunded & cancel registration.
- `POST /api/admin/registrations/:id/resend-ticket` *(alias: `/api/admin/resend-email`)* — Resend confirmation PDF Hall Ticket or status email.
- `GET /api/admin/email-preview/:id` — View locally rendered email HTML preview.
- `GET/POST /api/admin/events`, `PATCH /api/admin/events/:id` — Manage event fees, team limits, status & create new events.
- `GET/POST /api/admin/admins`, `PATCH /api/admin/admins/:id` — Manage role-based admin accounts (`SUPER_ADMIN`).
- `DELETE /api/admin/registrations/:id` *(aliases: `/api/admin/delete`, `/api/admin/delete-test`, `/api/admin/cleanup`)* — Remove test/unwanted entries cleanly.
- `GET /api/admin/audit-logs` — View system & admin audit trail.

---

## 6. Local Development Setup

```bash
# 1. Install dependencies (root frontend + backend server)
npm install
npm --prefix server install

# 2. Configure backend environment
cp server/.env.example server/.env
# Fill in DATABASE_URL, JWT_SECRET, PAYEE_UPI_ID, PAYEE_NAME, SMTP/Resend settings, and SEED_ADMIN_*

# 3. Run PostgreSQL migrations & seed 25 events + initial Super Admin
npm --prefix server run db:init

# 4. Start frontend (:5173) + API server (:8787) concurrently
npm run dev
```

Run checks anytime:
```bash
npm --prefix server test   # 15 automated backend & security tests
npm run lint              # Frontend/backend lint checks
npm run build             # Production Vite bundle check
```

---

## 7. Production Deployment Guide

### Step 1: PostgreSQL Database (Neon or Supabase)
1. Provision a PostgreSQL database (Neon pooled URI or Supabase Session Pooler port `5432`).
2. Save the connection URI as `DATABASE_URL` (e.g. `postgresql://...?sslmode=verify-full`).

### Step 2: Backend Hosting (Render or Railway)
- **Render (Blueprint included in `render.yaml`):**
  1. Connect repository -> Render detects `render.yaml` (`rootDir: server`).
  2. Set secret environment variables (`DATABASE_URL`, `SITE_URL`, `ALLOWED_ORIGINS`, `PAYEE_UPI_ID`, `PAYEE_NAME`, `SMTP_USER`, `SMTP_PASS`, `ORGANISER_ALERT_EMAILS`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`).
  3. On initial deploy, run `npm run db:seed` once from Render Shell to seed the 25 events and `SUPER_ADMIN` (`db:migrate` already runs automatically on start).
- **Railway (`server/railway.json`):**
  1. Set service Root Directory to `server`.
  2. Configure the same environment variables (`PORT` injected automatically by Railway).
  3. Health check uses `GET /api/health`.

### Step 3: Frontend Hosting (Vercel or Cloudflare Pages)
1. Import repository with default root build (`npm run build`, output `dist`, SPA routing configured in [vercel.json](./vercel.json)).
2. Set **`VITE_API_URL`** to your deployed HTTPS backend URL (without trailing slash, e.g. `https://esplendidez27-api.onrender.com`).
3. Ensure `SITE_URL` and `ALLOWED_ORIGINS` on the backend match the exact deployed frontend URL (`https://your-site.vercel.app`) so CORS accepts browser requests.

### Step 4: Uptime, Monitoring, Backups & Secret Hygiene
- **Keep-alive / Monitoring:** Monitor `GET https://<backend>/api/health` every 5 minutes (e.g. Pulsetic / UptimeRobot) to detect database/service outages and prevent free-tier cold starts.
- **Email Reliability:** Use Gmail SMTP App Password for modest volume or switch `MAIL_PROVIDER=resend` + `RESEND_API_KEY` (verified domain) for high-deliverability production traffic.
- **Database Backups:** Enable Neon/Supabase point-in-time recovery and run daily off-site snapshots (`pg_dump "$DATABASE_URL" -Fc -f backup.dump`).
- **Pre-Launch Rotation:** Before opening public registrations, rotate `DATABASE_URL` credentials, `JWT_SECRET`, `SMTP_PASS`, and your `SUPER_ADMIN` password via `server/.env` / hosting secrets, and verify live via the `/?test=1` (`TEST-01`, ₹1) flow.
