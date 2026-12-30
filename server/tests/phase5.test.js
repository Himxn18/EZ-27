import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { createServer } from '../index.js';
import { loadConfig } from '../src/config/env.js';
import { FEST_EVENTS_CATALOG } from '../src/config/eventsCatalog.js';
import { buildUpiUri } from '../src/services/paymentService.js';

function createPhase5MockPool() {
  const state = {
    events: new Map(FEST_EVENTS_CATALOG.map((e) => [e.id, { ...e }])),
    users: new Map(),
    teams: new Map(),
    teamMembers: [],
    registrations: [],
    payments: [],
    auditLogs: [],
    admins: new Map(),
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

    if (s.includes('FROM registrations r LEFT JOIN payments p ON p.registration_id = r.id')) {
      const target = params[0];
      const byReg = state.registrations.find(
        (r) => r.registration_number === target || r.id === target,
      );
      if (byReg) return { rows: [byReg], rowCount: 1 };
      const pay = state.payments.find((p) => p.payment_reference === target || p.id === target);
      if (pay) {
        const owner = state.registrations.find((r) => r.id === pay.registration_id);
        return { rows: owner ? [owner] : [], rowCount: owner ? 1 : 0 };
      }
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

    if (s.startsWith('SELECT COUNT(*)::int AS total FROM payments WHERE registration_id = $1')) {
      const total = state.payments.filter((p) => p.registration_id === params[0]).length;
      return { rows: [{ total }], rowCount: 1 };
    }

    if (s.startsWith('UPDATE payments SET upi_uri = $2')) {
      const pay = state.payments.find((p) => p.id === params[0]);
      if (!pay) return { rows: [], rowCount: 0 };
      pay.upi_uri = params[1];
      pay.qr_generated_at = params[2];
      pay.expires_at = params[3];
      return { rows: [pay], rowCount: 1 };
    }

    if (s.startsWith("UPDATE payments SET payment_status = 'REJECTED'")) {
      const pay = state.payments.find((p) => p.id === params[0] && p.payment_status === 'PENDING');
      if (pay) {
        pay.payment_status = 'REJECTED';
        pay.rejection_reason = 'Dynamic UPI QR session expired (5-minute timeout). Generate a fresh QR to retry.';
      }
      return { rows: [], rowCount: pay ? 1 : 0 };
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

    if (s.includes('FROM payments p JOIN registrations r ON r.id = p.registration_id')) {
      const id = params[0];
      const matches = state.payments.filter((p) => {
        const reg = state.registrations.find((r) => r.id === p.registration_id);
        return (
          p.id === id ||
          p.payment_reference === id ||
          reg?.id === id ||
          reg?.registration_number === id
        );
      });
      const latest = matches[matches.length - 1];
      if (!latest) return { rows: [], rowCount: 0 };
      const reg = state.registrations.find((r) => r.id === latest.registration_id);
      return {
        rows: [
          {
            ...latest,
            registration_number: reg.registration_number,
            registration_status: reg.registration_status,
            total_amount: reg.total_amount,
          },
        ],
        rowCount: 1,
      };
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

    if (s.startsWith('INSERT INTO audit_logs')) {
      state.auditLogs.push({ action: params[2], entity_id: params[4] });
      return { rows: [], rowCount: 1 };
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

test('buildUpiUri constructs a valid NPCI UPI payment link without %20/+ encoding issues', () => {
  const uri = buildUpiUri({
    payeeUpiId: '9394692830@okbizaxis',
    payeeName: 'Abhi Classes',
    amount: 350,
    paymentReference: 'EZ27-AA11BB22-1',
    transactionNote: "ESPLENDIDEZ '27 EZ27-AA11BB22 Quiz",
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(!uri.includes('+'));
  const url = new URL(uri);
  assert.equal(url.searchParams.get('pa'), '9394692830@okbizaxis');
  assert.equal(url.searchParams.get('pn'), 'Abhi Classes');
  assert.equal(url.searchParams.get('am'), '350.00');
  assert.equal(url.searchParams.get('cu'), 'INR');
  assert.equal(url.searchParams.get('tr'), 'EZ27-AA11BB22-1');
});

test('Phase 5 payment QR lifecycle, 5-min expiry regeneration, UTR validation & duplicate prevention', async () => {
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
    PAYEE_UPI_ID: '9394692830@okbizaxis',
    PAYEE_NAME: 'Abhi Classes',
  });
  const pool = createPhase5MockPool();
  // Short 15ms QR TTL in test to verify timeout regeneration cleanly
  const { server } = await createServer({ config, pool, runBootstrap: false, qrTtlMs: 300000 });
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const post = async (endpoint, body, token = '') => {
      const r = await fetch(`${baseUrl}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      return { status: r.status, body: await r.json() };
    };
    const get = async (endpoint, token = '') => {
      const r = await fetch(`${baseUrl}/${endpoint}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      return { status: r.status, body: await r.json() };
    };

    const reg1 = (
      await post('registrations', {
        event_id: 23, // Chess ₹300
        full_name: 'Nikhil Bora',
        email: 'nikhil@test.in',
        phone_number: '9876501111',
        college_name: 'USTM',
      })
    ).body;

    const reg2 = (
      await post('registrations', {
        event_id: 24, // E-Football ₹250
        full_name: 'Priya Kalita',
        email: 'priya@test.in',
        phone_number: '9876502222',
        college_name: 'USTM',
      })
    ).body;

    // 1. Submitting UTR BEFORE generating QR must fail
    const earlyUtr = await post(
      `registrations/${reg1.registration_number}/submit-payment`,
      { upi_transaction_id: '502948172635' },
      reg1.access_token,
    );
    assert.equal(earlyUtr.status, 400);

    // 2. Generate Dynamic UPI QR
    const qr1 = await post(
      'payments/generate-qr',
      { registration_id: reg1.registration_number },
      reg1.access_token,
    );
    assert.equal(qr1.status, 200);
    assert.equal(qr1.body.expected_amount, 300);
    assert.equal(qr1.body.payee_upi_id, '9394692830@okbizaxis');
    assert.ok(qr1.body.qr_data_url.startsWith('data:image/png;base64,'));
    assert.ok(qr1.body.ttl_seconds >= 290 && qr1.body.ttl_seconds <= 300);
    assert.equal(qr1.body.reused, false);

    // 3. Re-calling generate-qr before expiry returns exact same active session idempotently
    const qr1Again = await post(
      'payments/generate-qr',
      { registration_id: reg1.registration_number },
      reg1.access_token,
    );
    assert.equal(qr1Again.status, 200);
    assert.equal(qr1Again.body.payment_reference, qr1.body.payment_reference);
    assert.equal(qr1Again.body.reused, true);

    // 4. Simulate 5-minute expiry -> next generate-qr creates fresh attempt `-2`
    pool.state.payments[0].expires_at = new Date(Date.now() - 1000).toISOString();
    const qr1Refreshed = await post(
      'payments/generate-qr',
      { registration_id: reg1.registration_number },
      reg1.access_token,
    );
    assert.equal(qr1Refreshed.status, 200);
    assert.notEqual(qr1Refreshed.body.payment_reference, qr1.body.payment_reference);
    assert.equal(qr1Refreshed.body.reused, false);

    // 5. Reject mismatched payment_reference, invalid UTR format, tampered amount
    const wrongRef = await post(
      `registrations/${reg1.registration_number}/submit-payment`,
      { payment_reference: qr1.body.payment_reference, upi_transaction_id: '502948172635' },
      reg1.access_token,
    );
    assert.equal(wrongRef.status, 400);

    const badUtr = await post(
      'payments/submit-utr',
      { registration_id: reg1.registration_number, upi_transaction_id: '12345' },
      reg1.access_token,
    );
    assert.equal(badUtr.status, 400);

    const badAmt = await post(
      'payments/submit-utr',
      {
        registration_id: reg1.registration_number,
        upi_transaction_id: '502948172635',
        submitted_amount: 1,
      },
      reg1.access_token,
    );
    assert.equal(badAmt.status, 400);

    // 6. Valid UTR submission transitions to SUBMITTED + PENDING_VERIFICATION (NOT CONFIRMED)
    const submitOk = await post(
      `registrations/${reg1.registration_number}/submit-payment`,
      {
        payment_reference: qr1Refreshed.body.payment_reference,
        upi_transaction_id: '502948172635',
        transaction_date: '2026-12-30',
      },
      reg1.access_token,
    );
    assert.equal(submitOk.status, 200);
    assert.equal(submitOk.body.registration_status, 'PENDING_VERIFICATION');
    assert.equal(submitOk.body.raw_payment_status, 'SUBMITTED');
    assert.equal(submitOk.body.hall_ticket_number, null);

    // 7. Duplicate UTR across another registration must return 409
    await post(
      'payments/generate-qr',
      { registration_id: reg2.registration_number },
      reg2.access_token,
    );
    const dupUtr = await post(
      'payments/submit-utr',
      { registration_id: reg2.registration_number, upi_transaction_id: '502948172635' },
      reg2.access_token,
    );
    assert.equal(dupUtr.status, 409);

    // 8. GET /api/payments/:id/status returns payment state with IDOR protection
    const statusNoAuth = await get(`payments/${qr1Refreshed.body.payment_reference}/status`);
    assert.equal(statusNoAuth.status, 401);

    const statusWrongToken = await get(
      `payments/${qr1Refreshed.body.payment_reference}/status`,
      reg2.access_token,
    );
    assert.equal(statusWrongToken.status, 403);

    const statusOk = await get(
      `payments/${qr1Refreshed.body.payment_reference}/status`,
      reg1.access_token,
    );
    assert.equal(statusOk.status, 200);
    assert.equal(statusOk.body.payment_status, 'SUBMITTED');
    assert.equal(statusOk.body.upi_transaction_id, '502948172635');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
