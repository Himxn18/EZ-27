import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServer } from '../index.js';
import { loadConfig } from '../src/config/env.js';
import { FEST_EVENTS_CATALOG, generateNextEventCode } from '../src/config/eventsCatalog.js';
import { ADMIN_ROLES, hashPassword } from '../src/utils/security.js';

function createPhase7MockPool() {
  const state = {
    events: new Map(FEST_EVENTS_CATALOG.map((e) => [e.id, { ...e }])),
    users: new Map(),
    teams: new Map(),
    teamMembers: [],
    registrations: [],
    payments: [],
    auditLogs: [],
    admins: new Map(),
    revokedTokens: new Set(),
    ticketSeq: 0,
  };

  async function query(sql, params = []) {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s === 'BEGIN' || s === 'COMMIT' || s === 'ROLLBACK') return { rows: [], rowCount: 0 };
    if (s.startsWith('SELECT pg_advisory_xact_lock')) return { rows: [{}], rowCount: 1 };
    if (s === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };

    if (s.startsWith('SELECT * FROM events WHERE id = $1')) {
      const ev = state.events.get(Number(params[0]));
      return { rows: ev ? [ev] : [], rowCount: ev ? 1 : 0 };
    }
    if (s.startsWith('SELECT * FROM events WHERE UPPER(event_code) = UPPER($1)')) {
      const target = String(params[0]).toUpperCase();
      const ev = Array.from(state.events.values()).find((e) => e.event_code?.toUpperCase() === target);
      return { rows: ev ? [ev] : [], rowCount: ev ? 1 : 0 };
    }
    if (s.startsWith('SELECT * FROM events ORDER BY id ASC')) {
      return { rows: Array.from(state.events.values()), rowCount: state.events.size };
    }

    if (s.startsWith('SELECT id, name, username, email, password_hash, role, is_active, created_at FROM admins')) {
      const id = String(params[0]).trim();
      const adm = Array.from(state.admins.values()).find(
        (a) => a.email.toLowerCase() === id.toLowerCase() || a.username === id,
      );
      return { rows: adm ? [adm] : [], rowCount: adm ? 1 : 0 };
    }
    if (s.startsWith('SELECT id, name, username, email, role, is_active, created_at FROM admins WHERE id = $1')) {
      const adm = state.admins.get(params[0]);
      return { rows: adm ? [adm] : [], rowCount: adm ? 1 : 0 };
    }
    if (s.startsWith('SELECT 1 FROM revoked_tokens WHERE jti = $1')) {
      return { rows: [], rowCount: 0 };
    }

    if (s.includes('FROM registrations r LEFT JOIN payments p ON p.registration_id = r.id')) {
      const t = params[0];
      const byReg = state.registrations.find((r) => r.registration_number === t || r.id === t);
      if (byReg) return { rows: [byReg], rowCount: 1 };
      const pay = state.payments.find((p) => p.payment_reference === t || p.id === t);
      if (pay) {
        const owner = state.registrations.find((r) => r.id === pay.registration_id);
        return { rows: owner ? [owner] : [], rowCount: owner ? 1 : 0 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (s.includes('FROM payments p JOIN registrations r ON r.id = p.registration_id WHERE p.')) {
      const id = params[0];
      const matches = state.payments.filter((p) => {
        const reg = state.registrations.find((r) => r.id === p.registration_id);
        return p.id === id || p.payment_reference === id || reg?.id === id || reg?.registration_number === id;
      });
      const latest = matches[matches.length - 1];
      return { rows: latest ? [{ payment_id: latest.id, registration_id: latest.registration_id }] : [], rowCount: latest ? 1 : 0 };
    }

    if (s === 'SELECT * FROM registrations WHERE id = $1 FOR UPDATE') {
      const r = state.registrations.find((x) => x.id === params[0]);
      return { rows: r ? [{ ...r }] : [], rowCount: r ? 1 : 0 };
    }
    if (s === 'SELECT * FROM payments WHERE id = $1 FOR UPDATE') {
      const p = state.payments.find((x) => x.id === params[0]);
      return { rows: p ? [{ ...p }] : [], rowCount: p ? 1 : 0 };
    }
    if (s === 'SELECT * FROM audit_logs WHERE idempotency_key = $1 LIMIT 1') {
      const a = state.auditLogs.find((x) => x.idempotency_key === params[0]);
      return { rows: a ? [a] : [], rowCount: a ? 1 : 0 };
    }
    if (s.startsWith("SELECT id, payment_reference FROM payments WHERE registration_id = $1 AND payment_status = 'VERIFIED'")) {
      const p = state.payments.find((x) => x.registration_id === params[0] && x.payment_status === 'VERIFIED');
      return { rows: p ? [p] : [], rowCount: p ? 1 : 0 };
    }
    if (s.includes("WHERE upi_transaction_id = $1 AND payment_status IN ('SUBMITTED', 'VERIFIED') AND registration_id <> $2")) {
      const p = state.payments.find(
        (x) =>
          x.upi_transaction_id === params[0] &&
          (x.payment_status === 'SUBMITTED' || x.payment_status === 'VERIFIED') &&
          x.registration_id !== params[1],
      );
      return { rows: p ? [p] : [], rowCount: p ? 1 : 0 };
    }
    if (s.startsWith("UPDATE payments SET upi_transaction_id = $2, submitted_amount = expected_amount, payment_status = 'VERIFIED'")) {
      const p = state.payments.find((x) => x.id === params[0]);
      if (p) {
        p.upi_transaction_id = params[1];
        p.submitted_amount = p.expected_amount;
        p.payment_status = 'VERIFIED';
        p.verified_at = new Date().toISOString();
      }
      return { rows: [], rowCount: p ? 1 : 0 };
    }
    if (s.startsWith("UPDATE registrations SET registration_status = 'CONFIRMED'")) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (r) {
        r.registration_status = 'CONFIRMED';
        r.payment_status = 'VERIFIED';
        r.verified_at = new Date().toISOString();
        r.hall_ticket_number = params[2];
      }
      return { rows: [], rowCount: r ? 1 : 0 };
    }
    if (s.startsWith('UPDATE registrations SET hall_ticket_path = $2')) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (r) r.hall_ticket_path = params[1];
      return { rows: [], rowCount: r ? 1 : 0 };
    }
    if (s.startsWith("UPDATE payments SET payment_status = 'REJECTED', rejection_reason = $2")) {
      const p = state.payments.find((x) => x.id === params[0]);
      if (p) {
        p.payment_status = 'REJECTED';
        p.rejection_reason = params[1];
      }
      return { rows: [], rowCount: p ? 1 : 0 };
    }
    if (s.startsWith("UPDATE registrations SET registration_status = 'PENDING_PAYMENT', payment_status = 'REJECTED'")) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (r) {
        r.registration_status = 'PENDING_PAYMENT';
        r.payment_status = 'REJECTED';
      }
      return { rows: [], rowCount: r ? 1 : 0 };
    }
    if (s.includes('FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = $1 FOR UPDATE OF r')) {
      const reg = state.registrations.find((r) => r.id === params[0]);
      const ev = reg ? state.events.get(reg.event_id) : null;
      return { rows: reg ? [{ ...reg, event_name: ev.event_name }] : [], rowCount: reg ? 1 : 0 };
    }
    if (s.includes('FROM payments WHERE registration_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE')) {
      const list = state.payments.filter((p) => p.registration_id === params[0]);
      const latest = list[list.length - 1] || null;
      return { rows: latest ? [latest] : [], rowCount: latest ? 1 : 0 };
    }
    if (s.startsWith('UPDATE payments SET upi_uri = $2')) {
      const pay = state.payments.find((p) => p.id === params[0]);
      if (pay) {
        pay.upi_uri = params[1];
        pay.qr_generated_at = params[2];
        pay.expires_at = params[3];
      }
      return { rows: pay ? [pay] : [], rowCount: pay ? 1 : 0 };
    }
    if (s.includes('FROM payments WHERE upi_transaction_id = $1')) {
      return { rows: [], rowCount: 0 };
    }
    if (s.startsWith('UPDATE payments SET upi_transaction_id = $2')) {
      const pay = state.payments.find((p) => p.id === params[0] && p.payment_status === 'PENDING');
      if (pay) {
        pay.upi_transaction_id = params[1];
        pay.submitted_amount = params[2];
        pay.transaction_date = params[3];
        pay.payment_status = 'SUBMITTED';
        pay.submitted_at = new Date().toISOString();
      }
      return { rows: pay ? [pay] : [], rowCount: pay ? 1 : 0 };
    }
    if (s.startsWith("UPDATE registrations SET registration_status = 'PENDING_VERIFICATION'")) {
      const reg = state.registrations.find((r) => r.id === params[0]);
      if (reg) {
        reg.registration_status = 'PENDING_VERIFICATION';
        reg.payment_status = 'SUBMITTED';
      }
      return { rows: [], rowCount: reg ? 1 : 0 };
    }
    if (s.includes('FROM registrations r JOIN users u ON u.id = r.user_id JOIN events e')) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (!r) return { rows: [], rowCount: 0 };
      const u = state.users.get(r.user_id);
      const e = state.events.get(r.event_id);
      const p = state.payments.filter((pay) => pay.registration_id === r.id).slice(-1)[0] || {};
      return {
        rows: [
          {
            registration_uuid: r.id,
            registration_number: r.registration_number,
            user_id: r.user_id,
            event_id: r.event_id,
            team_id: r.team_id,
            registration_status: r.registration_status,
            payment_status: r.payment_status,
            total_amount: r.total_amount,
            registered_at: r.registered_at,
            reg_verified_at: r.verified_at,
            hall_ticket_number: r.hall_ticket_number,
            hall_ticket_path: r.hall_ticket_path || null,
            is_test: r.is_test,
            full_name: u.full_name,
            email: u.email,
            phone_number: u.phone_number,
            college_name: u.college_name,
            course: u.course,
            state: u.state,
            city: u.city,
            event_code: e.event_code,
            event_name: e.event_name,
            event_category: e.event_category,
            registration_fee: e.registration_fee,
            group_fee: e.group_fee,
            per_member: e.per_member,
            registration_type: e.registration_type,
            team_name: null,
            payment_id: p.id || null,
            payment_reference: p.payment_reference || null,
            upi_transaction_id: p.upi_transaction_id || null,
            expected_amount: p.expected_amount ?? null,
            submitted_amount: p.submitted_amount ?? null,
            payment_method: p.payment_method || null,
            latest_payment_status: p.payment_status || null,
            upi_uri: p.upi_uri || null,
            transaction_date: p.transaction_date || null,
            payment_submitted_at: p.submitted_at || null,
            payment_verified_at: p.verified_at || null,
            rejection_reason: p.rejection_reason || null,
            payment_created_at: p.created_at || null,
          },
        ],
        rowCount: 1,
      };
    }
    if (s.includes('FROM registrations r JOIN users u ON u.id = r.user_id WHERE r.event_id = $1')) {
      return { rows: [], rowCount: 0 };
    }
    if (s.startsWith('INSERT INTO users')) {
      const user = {
        id: crypto.randomUUID(),
        full_name: params[0],
        email: String(params[1]).toLowerCase(),
        phone_number: params[2],
        college_name: params[3],
        course: params[4],
        state: params[5],
        city: params[6],
      };
      state.users.set(user.id, user);
      return { rows: [user], rowCount: 1 };
    }
    if (s.startsWith("SELECT nextval('hall_ticket_seq')")) {
      state.ticketSeq += 1;
      return { rows: [{ seq_no: String(state.ticketSeq) }], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO registrations')) {
      const reg = {
        id: crypto.randomUUID(),
        registration_number: params[0],
        user_id: params[1],
        event_id: params[2],
        team_id: params[3],
        registration_status: params[4],
        payment_status: params[5],
        total_amount: params[6],
        registered_at: new Date().toISOString(),
        verified_at: params[7],
        hall_ticket_number: params[8],
        hall_ticket_path: null,
        access_token_hash: params[9],
        is_test: params[10],
      };
      state.registrations.push(reg);
      return { rows: [reg], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO payments')) {
      const pay = {
        id: crypto.randomUUID(),
        registration_id: params[0],
        payment_reference: params[1],
        upi_transaction_id: null,
        expected_amount: params[2],
        submitted_amount: params[3],
        payment_method: params[4],
        payment_status: params[5],
        upi_uri: null,
        transaction_date: null,
        qr_generated_at: null,
        expires_at: null,
        submitted_at: null,
        verified_at: params[6],
        rejection_reason: null,
        created_at: new Date().toISOString(),
      };
      state.payments.push(pay);
      return { rows: [pay], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO audit_logs (registration_id, action')) {
      const key = params[4];
      if (state.auditLogs.some((a) => a.idempotency_key === key)) {
        return { rows: [], rowCount: 0 };
      }
      const row = { id: crypto.randomUUID(), action: params[1], idempotency_key: key };
      state.auditLogs.push(row);
      return { rows: [row], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO audit_logs')) {
      const row = { id: crypto.randomUUID(), action: params[2], idempotency_key: params[8] };
      if (row.idempotency_key && state.auditLogs.some((a) => a.idempotency_key === row.idempotency_key)) {
        return { rows: [], rowCount: 0 };
      }
      state.auditLogs.push(row);
      return { rows: [row], rowCount: 1 };
    }

    throw new Error(`Unhandled mock SQL query: ${s}`);
  }

  return {
    state,
    query,
    async connect() {
      return { query, release() {} };
    },
  };
}

test('events have unique category-based event codes (TECH-01, SPORTS-01, etc.)', () => {
  const codes = FEST_EVENTS_CATALOG.map((e) => e.event_code);
  assert.equal(new Set(codes).size, FEST_EVENTS_CATALOG.length);
  assert.equal(FEST_EVENTS_CATALOG.find((e) => e.id === 1).event_code, 'SPORTS-01');
  assert.equal(FEST_EVENTS_CATALOG.find((e) => e.id === 13).event_code, 'TECH-01');
  assert.equal(generateNextEventCode('Technical', codes), 'TECH-06');
  assert.equal(generateNextEventCode('Sports', codes), 'SPORTS-08');
});

test('Phase 7 PDF hall ticket storage, single-delivery idempotent emails, retries & failure resilience', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ez27-phase7-'));
  const sentEmails = [];
  let transientFailuresRemaining = 2;
  let forceOutage = false;

  const mockTransporter = {
    async sendMail(msg) {
      if (forceOutage) {
        throw new Error('SMTP connection timed out');
      }
      if (transientFailuresRemaining > 0 && msg.subject.includes('Official Hall Ticket Confirmed')) {
        transientFailuresRemaining -= 1;
        throw new Error('Temporary 421 rate glitch');
      }
      sentEmails.push(msg);
      return { messageId: `<msg-${sentEmails.length}@test>` };
    },
  };

  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
    HALL_TICKET_DIR: path.join(tmpDir, 'tickets'),
    ORGANISER_ALERT_EMAILS: 'organiser1@test.local, organiser2@test.local',
  });

  const pool = createPhase7MockPool();
  const adminId = crypto.randomUUID();
  pool.state.admins.set(adminId, {
    id: adminId,
    name: 'Super Admin',
    username: 'organiser',
    email: 'admin@test.local',
    password_hash: await hashPassword('StrongPass@2027'),
    role: ADMIN_ROLES.SUPER_ADMIN,
    is_active: true,
    created_at: new Date().toISOString(),
  });

  const { server, emailService } = await createServer({
    config,
    pool,
    runBootstrap: false,
    emailOptions: {
      outboxDir: path.join(tmpDir, 'outbox'),
      customTransporter: mockTransporter,
      maxAttempts: 3,
      retryDelayMs: 5,
    },
  });
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const call = async (method, endpoint, body, token = '') => {
      const r = await fetch(`${baseUrl}/${endpoint}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const isPdf = (r.headers.get('content-type') || '').includes('pdf');
      return {
        status: r.status,
        body: isPdf ? Buffer.from(await r.arrayBuffer()) : await r.json(),
      };
    };

    // 1. Lookup event by event_code TECH-01
    const techEvent = await call('GET', 'events/TECH-01');
    assert.equal(techEvent.status, 200);
    assert.equal(techEvent.body.id, 13);
    assert.equal(techEvent.body.event_code, 'TECH-01');

    const adminToken = (await call('POST', 'admin/login', { user: 'organiser', password: 'StrongPass@2027' })).body.token;

    // 2. Register paid event -> triggers 1 Welcome email + 1 Organiser Alert email
    const reg = (
      await call('POST', 'registrations', {
        event_id: 13, // TECH-01 Coding Competition Rs.300
        full_name: 'Kiran Das',
        email: 'kiran@test.in',
        phone_number: '9876543299',
        college_name: 'USTM',
      })
    ).body;
    await emailService.flushPending();
    assert.equal(sentEmails.filter((m) => m.to === 'kiran@test.in').length, 1);
    assert.equal(sentEmails.filter((m) => m.to.includes('organiser1@test.local')).length, 1);

    // 3. Cannot download PDF ticket before verification (409)
    const earlyPdf = await call('GET', `registrations/${reg.registration_number}/ticket`, undefined, reg.access_token);
    assert.equal(earlyPdf.status, 409);

    // 4. Submit UTR -> triggers 1 utr_submitted email + 1 payment_review alert
    await call('POST', 'payments/generate-qr', { registration_id: reg.registration_number }, reg.access_token);
    await call(
      'POST',
      `registrations/${reg.registration_number}/submit-payment`,
      { upi_transaction_id: '888877776666' },
      reg.access_token,
    );
    await emailService.flushPending();
    assert.equal(sentEmails.filter((m) => m.subject.includes('Payment Submitted for Verification')).length, 1);
    assert.equal(sentEmails.filter((m) => m.subject.includes('Verify ₹300 UTR')).length, 1);

    // 5. Approve payment -> retries 2 transient errors and sends EXACTLY ONE Hall Ticket PDF email
    const approveRes = await call(
      'POST',
      `admin/payments/${reg.payment.payment_reference}/approve`,
      {},
      adminToken,
    );
    assert.equal(approveRes.status, 200);
    await emailService.flushPending();

    const hallTicketMails = sentEmails.filter((m) => m.subject.includes('Official Hall Ticket Confirmed'));
    assert.equal(hallTicketMails.length, 1);
    assert.ok(hallTicketMails[0].attachments.some((a) => a.filename.endsWith('-hall-ticket.pdf')));

    // Attempting duplicate hall_ticket dispatch with same idempotencyKey is blocked cleanly
    const dupMailAttempt = await emailService.sendParticipantEmail({
      kind: 'hall_ticket',
      registration: approveRes.body,
      idempotencyKey: `MAIL:hall_ticket:${approveRes.body.registration_uuid}`,
    });
    assert.equal(dupMailAttempt.duplicateBlocked, true);
    assert.equal(sentEmails.filter((m) => m.subject.includes('Official Hall Ticket Confirmed')).length, 1);

    // 6. PDF persisted on disk & downloadable via /ticket and /qr
    const ticketFile = path.join(config.hallTicketDir, `${reg.registration_number}-hall-ticket.pdf`);
    const stat = await fs.stat(ticketFile);
    assert.ok(stat.size > 1000);

    const pdfDownload = await call('GET', `registrations/${reg.registration_number}/ticket`, undefined, reg.access_token);
    assert.equal(pdfDownload.status, 200);
    assert.equal(pdfDownload.body.subarray(0, 5).toString(), '%PDF-');

    const qrRes = await call('GET', `registrations/${reg.registration_number}/qr`, undefined, reg.access_token);
    assert.equal(qrRes.status, 200);
    assert.equal(qrRes.body.eventCode, 'TECH-01');
    assert.ok(qrRes.body.qrDataUrl.startsWith('data:image/png;base64,'));

    // 7. Rejection triggers payment_rejected email containing reason
    const reg2 = (
      await call('POST', 'registrations', {
        event_id: 23,
        full_name: 'Meera Nath',
        email: 'meera@test.in',
        phone_number: '9876543288',
        college_name: 'USTM',
      })
    ).body;
    await call('POST', 'payments/generate-qr', { registration_id: reg2.registration_number }, reg2.access_token);
    await call(
      'POST',
      `registrations/${reg2.registration_number}/submit-payment`,
      { upi_transaction_id: '555566667777' },
      reg2.access_token,
    );
    await call(
      'POST',
      `admin/payments/${reg2.payment.payment_reference}/reject`,
      { reason: 'Amount mismatch on bank alert' },
      adminToken,
    );
    await emailService.flushPending();
    const rejMail = sentEmails.find((m) => m.to === 'meera@test.in' && m.subject.includes('Rejected'));
    assert.ok(rejMail);
    assert.ok(rejMail.html.includes('Amount mismatch on bank alert'));

    // 8. SMTP outage must NOT break confirmation, and admin manual resend recovers cleanly
    forceOutage = true;
    const reg3 = (
      await call('POST', 'registrations', {
        event_id: 24,
        full_name: 'Outage User',
        email: 'outage@test.in',
        phone_number: '9876543277',
        college_name: 'USTM',
      })
    ).body;
    await call('POST', 'payments/generate-qr', { registration_id: reg3.registration_number }, reg3.access_token);
    await call(
      'POST',
      `registrations/${reg3.registration_number}/submit-payment`,
      { upi_transaction_id: '999900001111' },
      reg3.access_token,
    );
    const app3 = await call('POST', `admin/payments/${reg3.payment.payment_reference}/approve`, {}, adminToken);
    assert.equal(app3.status, 200);
    assert.equal(app3.body.registration_status, 'CONFIRMED');
    await emailService.flushPending();
    assert.ok(pool.state.auditLogs.some((l) => l.action === 'EMAIL_DELIVERY_FAILED'));

    forceOutage = false;
    const resend = await call(
      'POST',
      `admin/registrations/${reg3.registration_number}/resend-ticket`,
      {},
      adminToken,
    );
    assert.equal(resend.status, 200);
    assert.equal(resend.body.ok, true);
    assert.equal(
      sentEmails.filter((m) => m.to === 'outage@test.in' && m.subject.includes('Official Hall Ticket Confirmed')).length,
      1,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
