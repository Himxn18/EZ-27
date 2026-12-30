import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServer } from '../index.js';
import { loadConfig } from '../src/config/env.js';
import { FEST_EVENTS_CATALOG } from '../src/config/eventsCatalog.js';
import { ADMIN_ROLES, hashPassword } from '../src/utils/security.js';

function createPhase6MockPool() {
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
    lockQueue: Promise.resolve(),
  };

  // Serialize queries inside FOR UPDATE sections to emulate PostgreSQL row-level locking accurately.
  async function withLock() {
    let release;
    const prev = state.lockQueue;
    state.lockQueue = new Promise((res) => (release = res));
    await prev;
    return { release };
  }

  async function query(sql, params = []) {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s === 'BEGIN' || s === 'COMMIT' || s === 'ROLLBACK') return { rows: [], rowCount: 0 };
    if (s.startsWith('SELECT pg_advisory_xact_lock')) return { rows: [{}], rowCount: 1 };
    if (s === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };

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
      return { rows: state.revokedTokens.has(params[0]) ? [{}] : [], rowCount: state.revokedTokens.has(params[0]) ? 1 : 0 };
    }
    if (s.startsWith('INSERT INTO revoked_tokens')) {
      state.revokedTokens.add(params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('DELETE FROM revoked_tokens')) return { rows: [], rowCount: 0 };

    if (s.startsWith('SELECT * FROM events WHERE id = $1')) {
      const ev = state.events.get(Number(params[0]));
      return { rows: ev ? [ev] : [], rowCount: ev ? 1 : 0 };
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
      if (!latest) return { rows: [], rowCount: 0 };
      return { rows: [{ payment_id: latest.id, registration_id: latest.registration_id }], rowCount: 1 };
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
        p.verified_by = params[2];
        p.rejection_reason = null;
      }
      return { rows: [], rowCount: p ? 1 : 0 };
    }

    if (s.startsWith("UPDATE registrations SET registration_status = 'CONFIRMED'")) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (r) {
        r.registration_status = 'CONFIRMED';
        r.payment_status = 'VERIFIED';
        r.verified_at = new Date().toISOString();
        r.verified_by = params[1];
        r.hall_ticket_number = params[2];
      }
      return { rows: [], rowCount: r ? 1 : 0 };
    }

    if (s.startsWith("UPDATE payments SET payment_status = 'REJECTED', rejection_reason = $2")) {
      const p = state.payments.find((x) => x.id === params[0]);
      if (p) {
        p.payment_status = 'REJECTED';
        p.rejection_reason = params[1];
        p.verified_at = new Date().toISOString();
        p.verified_by = params[2];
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

    if (s.startsWith("UPDATE payments SET payment_status = 'REFUNDED'")) {
      const p = state.payments.find((x) => x.id === params[0]);
      if (p) {
        p.payment_status = 'REFUNDED';
        p.rejection_reason = params[1];
      }
      return { rows: [], rowCount: p ? 1 : 0 };
    }

    if (s.startsWith("UPDATE registrations SET registration_status = 'CANCELLED', payment_status = 'REFUNDED'")) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (r) {
        r.registration_status = 'CANCELLED';
        r.payment_status = 'REFUNDED';
      }
      return { rows: [], rowCount: r ? 1 : 0 };
    }

    if (s.includes('FROM payments p JOIN registrations r ON r.id = p.registration_id JOIN users u')) {
      return { rows: [], rowCount: 0 };
    }

    if (s.includes('FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = $1 FOR UPDATE OF r')) {
      const reg = state.registrations.find((r) => r.id === params[0]);
      if (!reg) return { rows: [], rowCount: 0 };
      const ev = state.events.get(reg.event_id);
      return { rows: [{ ...reg, event_name: ev.event_name }], rowCount: 1 };
    }

    if (s.includes('FROM payments WHERE registration_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE')) {
      const list = state.payments.filter((p) => p.registration_id === params[0]);
      const latest = list[list.length - 1] || null;
      return { rows: latest ? [latest] : [], rowCount: latest ? 1 : 0 };
    }

    if (s.startsWith('SELECT COUNT(*)::int AS total FROM payments')) {
      const total = state.payments.filter((p) => p.registration_id === params[0]).length;
      return { rows: [{ total }], rowCount: 1 };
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

    if (s.startsWith('INSERT INTO payments ( registration_id, payment_reference, expected_amount, payment_method')) {
      const pay = {
        id: crypto.randomUUID(),
        registration_id: params[0],
        payment_reference: params[1],
        upi_transaction_id: null,
        expected_amount: params[2],
        submitted_amount: null,
        payment_method: 'DYNAMIC_UPI_QR',
        payment_status: 'PENDING',
        upi_uri: params[3],
        transaction_date: null,
        qr_generated_at: params[4],
        expires_at: params[5],
        submitted_at: null,
        verified_at: null,
        rejection_reason: null,
        created_at: new Date().toISOString(),
      };
      state.payments.push(pay);
      return { rows: [pay], rowCount: 1 };
    }

    if (s.startsWith("UPDATE registrations SET registration_status = 'PENDING_PAYMENT', payment_status = 'PENDING'")) {
      const reg = state.registrations.find((r) => r.id === params[0]);
      if (reg) {
        reg.registration_status = 'PENDING_PAYMENT';
        reg.payment_status = 'PENDING';
      }
      return { rows: [], rowCount: reg ? 1 : 0 };
    }

    if (s.includes('FROM payments WHERE upi_transaction_id = $1')) {
      const hit = state.payments.find(
        (p) =>
          p.upi_transaction_id === params[0] &&
          (p.payment_status === 'SUBMITTED' || p.payment_status === 'VERIFIED') &&
          p.id !== params[1],
      );
      return { rows: hit ? [hit] : [], rowCount: hit ? 1 : 0 };
    }

    if (s.startsWith('UPDATE payments SET upi_transaction_id = $2')) {
      const pay = state.payments.find((p) => p.id === params[0] && p.payment_status === 'PENDING');
      if (!pay) return { rows: [], rowCount: 0 };
      pay.upi_transaction_id = params[1];
      pay.submitted_amount = params[2];
      pay.transaction_date = params[3];
      pay.payment_status = 'SUBMITTED';
      pay.submitted_at = new Date().toISOString();
      pay.rejection_reason = null;
      return { rows: [pay], rowCount: 1 };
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
            hall_ticket_path: null,
            is_test: r.is_test,
            full_name: u.full_name,
            email: u.email,
            phone_number: u.phone_number,
            college_name: u.college_name,
            course: u.course,
            state: u.state,
            city: u.city,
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
      const [eventId, email, phone] = params;
      const hit = state.registrations.find((r) => {
        if (r.event_id !== Number(eventId)) return false;
        const u = state.users.get(r.user_id);
        return u && (u.email === String(email).toLowerCase() || u.phone_number === phone);
      });
      return { rows: hit ? [hit] : [], rowCount: hit ? 1 : 0 };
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

    if (s.startsWith('UPDATE registrations SET hall_ticket_path = $2')) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (r) r.hall_ticket_path = params[1];
      return { rows: [], rowCount: r ? 1 : 0 };
    }

    if (s.startsWith('INSERT INTO audit_logs (registration_id, action')) {
      const key = params[4];
      if (state.auditLogs.some((a) => a.idempotency_key === key)) return { rows: [], rowCount: 0 };
      const row = { id: crypto.randomUUID(), action: params[1], idempotency_key: key };
      state.auditLogs.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (s.startsWith('INSERT INTO audit_logs')) {
      const logRow = {
        id: crypto.randomUUID(),
        admin_id: params[0],
        registration_id: params[1],
        action: params[2],
        entity_type: params[3],
        entity_id: params[4],
        idempotency_key: params[8],
      };
      if (logRow.idempotency_key && state.auditLogs.some((a) => a.idempotency_key === logRow.idempotency_key)) {
        return { rows: [], rowCount: 0 };
      }
      state.auditLogs.push(logRow);
      return { rows: [], rowCount: 1 };
    }

    throw new Error(`Unhandled mock SQL query: ${s}`);
  }

  return {
    state,
    query,
    async connect() {
      let txLock = null;
      return {
        async query(sql, params) {
          if (sql === 'BEGIN') txLock = await withLock();
          return query(sql, params);
        },
        release() {
          if (txLock) {
            txLock.release();
            txLock = null;
          }
        },
      };
    },
  };
}

test('Phase 6 admin login/logout, RBAC roles, concurrent payment approval locking, rejection resubmission & refund', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ez27-p6-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
    HALL_TICKET_DIR: path.join(tmpDir, 'tickets'),
  });
  const pool = createPhase6MockPool();
  const passHash = await hashPassword('StrongPass@2027');

  const verifierId = crypto.randomUUID();
  const managerId = crypto.randomUUID();
  pool.state.admins.set(verifierId, {
    id: verifierId,
    name: 'Pay Verifier',
    username: 'verifier',
    email: 'verifier@test.local',
    password_hash: passHash,
    role: ADMIN_ROLES.PAYMENT_VERIFIER,
    is_active: true,
    created_at: new Date().toISOString(),
  });
  pool.state.admins.set(managerId, {
    id: managerId,
    name: 'Reg Manager',
    username: 'regmgr',
    email: 'regmgr@test.local',
    password_hash: passHash,
    role: ADMIN_ROLES.REGISTRATION_MANAGER,
    is_active: true,
    created_at: new Date().toISOString(),
  });

  const { server, emailService } = await createServer({ config, pool, runBootstrap: false });
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const call = async (method, endpoint, body, token = '', extraHeaders = {}) => {
      const r = await fetch(`${baseUrl}/${endpoint}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...extraHeaders,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      return { status: r.status, body: await r.json() };
    };

    // 1. Admin auth + logout token revocation
    assert.equal((await call('GET', 'admin/me')).status, 401);
    assert.equal((await call('POST', 'admin/login', { email: 'verifier@test.local', password: 'wrong' })).status, 401);

    const vLogin = await call('POST', 'admin/login', { email: 'verifier@test.local', password: 'StrongPass@2027' });
    assert.equal(vLogin.status, 200);
    const verifierToken = vLogin.body.token;
    assert.equal((await call('GET', 'admin/me', undefined, verifierToken)).status, 200);

    const vTemp = await call('POST', 'admin/login', { user: 'verifier', password: 'StrongPass@2027' });
    const tempToken = vTemp.body.token;
    assert.equal((await call('POST', 'admin/logout', {}, tempToken)).status, 200);
    assert.equal((await call('GET', 'admin/me', undefined, tempToken)).status, 401);

    const mgrToken = (await call('POST', 'admin/login', { user: 'regmgr', password: 'StrongPass@2027' })).body.token;

    // 2. Register 2 participants & submit UTR on reg1
    const reg1 = (
      await call('POST', 'registrations', {
        event_id: 23, // Chess 300
        full_name: 'Student A',
        email: 'stua@test.in',
        phone_number: '9876540001',
        college_name: 'USTM',
      })
    ).body;
    await call('POST', 'payments/generate-qr', { registration_id: reg1.registration_number }, reg1.access_token);
    await call(
      'POST',
      `registrations/${reg1.registration_number}/submit-payment`,
      { upi_transaction_id: '777788889999' },
      reg1.access_token,
    );

    // 3. RBAC check: REGISTRATION_MANAGER cannot approve/reject payments (403)
    const forbiddenApprove = await call(
      'POST',
      `admin/payments/${reg1.payment.payment_reference}/approve`,
      {},
      mgrToken,
    );
    assert.equal(forbiddenApprove.status, 403);

    // 4. Reject mismatched verification amount (400)
    const wrongAmt = await call(
      'POST',
      `admin/payments/${reg1.payment.payment_reference}/approve`,
      { amount: 100 },
      verifierToken,
    );
    assert.equal(wrongAmt.status, 400);

    // 5. Concurrent simultaneous approval race: ONLY ONE may succeed (200), second must return 409!
    const [raceA, raceB] = await Promise.all([
      call(
        'POST',
        `admin/payments/${reg1.payment.payment_reference}/approve`,
        {},
        verifierToken,
        { 'Idempotency-Key': 'race-key-1' },
      ),
      call(
        'POST',
        `admin/payments/${reg1.payment.payment_reference}/approve`,
        {},
        verifierToken,
        { 'Idempotency-Key': 'race-key-2' },
      ),
    ]);
    const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const approvedBody = raceA.status === 200 ? raceA.body : raceB.body;
    assert.equal(approvedBody.registration_status, 'CONFIRMED');
    assert.equal(approvedBody.raw_payment_status, 'VERIFIED');
    assert.equal(approvedBody.hall_ticket_number, 'EZ27-R00001');

    // 6. Idempotent replay with winning key returns 200 without re-issuing hall ticket
    const winningKey = raceA.status === 200 ? 'race-key-1' : 'race-key-2';
    const replay = await call(
      'POST',
      `admin/payments/${reg1.payment.payment_reference}/approve`,
      {},
      verifierToken,
      { 'Idempotency-Key': winningKey },
    );
    assert.equal(replay.status, 200);
    assert.equal(replay.body.idempotent_replay, true);
    assert.equal(replay.body.hall_ticket_number, 'EZ27-R00001');

    // 7. Rejection & controlled resubmission flow on reg2 without duplicate registrations
    const reg2 = (
      await call('POST', 'registrations', {
        event_id: 24, // E-Football 250
        full_name: 'Student B',
        email: 'stub@test.in',
        phone_number: '9876540002',
        college_name: 'USTM',
      })
    ).body;
    await call('POST', 'payments/generate-qr', { registration_id: reg2.registration_number }, reg2.access_token);
    await call(
      'POST',
      `registrations/${reg2.registration_number}/submit-payment`,
      { upi_transaction_id: '111122223333' },
      reg2.access_token,
    );

    const rejectRes = await call(
      'POST',
      `admin/payments/${reg2.payment.payment_reference}/reject`,
      { reason: 'UTR not visible in bank statement' },
      verifierToken,
    );
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.registration_status, 'PENDING_PAYMENT');
    assert.equal(rejectRes.body.raw_payment_status, 'REJECTED');

    // Resubmission creates attempt -2 and accepts new UTR cleanly
    const retryQr = await call('POST', 'payments/generate-qr', { registration_id: reg2.registration_number }, reg2.access_token);
    assert.equal(retryQr.status, 200);
    assert.notEqual(retryQr.body.payment_reference, reg2.payment.payment_reference);

    const retrySubmit = await call(
      'POST',
      `registrations/${reg2.registration_number}/submit-payment`,
      { payment_reference: retryQr.body.payment_reference, upi_transaction_id: '444455556666' },
      reg2.access_token,
    );
    assert.equal(retrySubmit.status, 200);

    // Trying to approve reg2 using already-verified reg1 UTR fails with 409
    const dupUtrApprove = await call(
      'POST',
      `admin/payments/${retryQr.body.payment_reference}/approve`,
      { utr: '777788889999' },
      verifierToken,
    );
    assert.equal(dupUtrApprove.status, 409);

    const reg2Approve = await call(
      'POST',
      `admin/payments/${retryQr.body.payment_reference}/approve`,
      {},
      verifierToken,
    );
    assert.equal(reg2Approve.status, 200);
    assert.equal(reg2Approve.body.hall_ticket_number, 'EZ27-R00002');

    // 8. Refund verified payment
    const refundRes = await call(
      'POST',
      `admin/payments/${retryQr.body.payment_reference}/refund`,
      { reason: 'Duplicate fee paid at desk' },
      verifierToken,
    );
    assert.equal(refundRes.status, 200);
    assert.equal(refundRes.body.raw_payment_status, 'REFUNDED');
    assert.equal(refundRes.body.registration_status, 'CANCELLED');
  } finally {
    await emailService.flushPending();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
