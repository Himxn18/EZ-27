import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from '../index.js';
import { loadConfig } from '../src/config/env.js';
import { FEST_EVENTS_CATALOG } from '../src/config/eventsCatalog.js';
import { createCacheService } from '../src/services/cacheService.js';
import { buildUpiUri } from '../src/services/paymentService.js';
import { buildHumanRegistrationNumber } from '../src/services/registrationService.js';
import { ADMIN_ROLES, signAdminJwt } from '../src/utils/security.js';

const migration006File = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../migrations/006_qr_invalidation_and_payment_audit.sql',
);

function createFakeRedisClient() {
  const store = new Map();
  return {
    status: 'ready',
    store,
    on() {},
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async set(key, value, ...opts) {
      if (opts.includes('NX') && store.has(key)) {
        return null;
      }
      store.set(key, value);
      return 'OK';
    },
    async del(...keys) {
      let deleted = 0;
      for (const k of keys) {
        if (store.delete(k)) deleted += 1;
      }
      return deleted;
    },
    async getdel(key) {
      const val = store.has(key) ? store.get(key) : null;
      store.delete(key);
      return val;
    },
    async scan(_cursor, _matchWord, pattern) {
      const prefix = String(pattern).replace(/\*$/, '');
      const keys = Array.from(store.keys()).filter((k) => k.startsWith(prefix));
      return ['0', keys];
    },
    async quit() {},
  };
}

function createPhase10MockPool() {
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
    eventQueryCount: 0,
  };

  async function query(sql, params = []) {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s === 'BEGIN' || s === 'COMMIT' || s === 'ROLLBACK') return { rows: [], rowCount: 0 };
    if (s.startsWith('SELECT pg_advisory_xact_lock')) return { rows: [{}], rowCount: 1 };
    if (s === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };

    if (s.startsWith('SELECT * FROM events ORDER BY id ASC')) {
      state.eventQueryCount += 1;
      return { rows: Array.from(state.events.values()), rowCount: state.events.size };
    }
    if (s.startsWith('SELECT * FROM events WHERE id = $1')) {
      const ev = state.events.get(Number(params[0]));
      return { rows: ev ? [ev] : [], rowCount: ev ? 1 : 0 };
    }
    if (s.startsWith('SELECT id, name, username, email, role, is_active')) {
      const adm = state.admins.get(params[0]);
      return { rows: adm ? [adm] : [], rowCount: adm ? 1 : 0 };
    }
    if (s.startsWith('SELECT 1 FROM revoked_tokens WHERE jti = $1')) {
      return { rows: [], rowCount: 0 };
    }
    if (s.startsWith('UPDATE events SET')) {
      const id = Number(params[0]);
      const ev = state.events.get(id);
      if (!ev) return { rows: [], rowCount: 0 };
      ev.registration_fee = 999;
      return { rows: [ev], rowCount: 1 };
    }

    if (s.includes('FROM registrations r JOIN users u ON u.id = r.user_id WHERE r.event_id = $1')) {
      const [eventId, email, phone] = params;
      const hit = state.registrations.find((r) => {
        if (r.event_id !== Number(eventId)) return false;
        if (r.registration_status === 'CANCELLED' || r.registration_status === 'REJECTED') return false;
        const u = state.users.get(r.user_id);
        return u && (u.email.toLowerCase() === String(email).toLowerCase() || u.phone_number === phone);
      });
      return { rows: hit ? [{ id: hit.id, registration_number: hit.registration_number }] : [], rowCount: hit ? 1 : 0 };
    }

    if (s.startsWith('INSERT INTO users')) {
      const [full_name, email, phone_number, college_name, course, stateName, city] = params;
      const lower = String(email).toLowerCase();
      let user = Array.from(state.users.values()).find((u) => u.email === lower);
      if (user) {
        Object.assign(user, { full_name, phone_number, college_name, course, state: stateName, city });
      } else {
        user = { id: crypto.randomUUID(), full_name, email: lower, phone_number, college_name, course, state: stateName, city };
        state.users.set(user.id, user);
      }
      return { rows: [user], rowCount: 1 };
    }

    if (s.startsWith('INSERT INTO teams')) {
      const team = { id: crypto.randomUUID(), team_name: params[0], team_leader_id: params[1], event_id: params[2] };
      state.teams.set(team.id, team);
      return { rows: [team], rowCount: 1 };
    }

    if (s.startsWith('INSERT INTO team_members')) {
      const isLeader = s.includes("'LEADER'");
      const member = {
        id: crypto.randomUUID(),
        team_id: params[0],
        user_id: isLeader ? params[1] : null,
        member_name: isLeader ? params[2] : params[1],
        member_role: isLeader ? 'LEADER' : 'MEMBER',
        created_at: new Date().toISOString(),
      };
      state.teamMembers.push(member);
      return { rows: [member], rowCount: 1 };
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

    if (s.startsWith('INSERT INTO payments ( registration_id, payment_reference, expected_amount, payment_method')) {
      const pay = {
        id: crypto.randomUUID(),
        registration_id: params[0],
        payment_reference: params[1],
        upi_transaction_id: null,
        expected_amount: params[2],
        submitted_amount: null,
        payment_method: 'DYNAMIC_UPI_QR',
        payment_app: null,
        payment_status: 'PENDING',
        upi_uri: params[3],
        qr_generated_at: params[4],
        qr_invalidated_at: null,
        expires_at: params[5],
        transaction_date: null,
        submitted_at: null,
        verified_at: null,
        rejection_reason: null,
        created_at: new Date().toISOString(),
      };
      state.payments.push(pay);
      return { rows: [pay], rowCount: 1 };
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
        payment_app: null,
        payment_status: params[5],
        upi_uri: null,
        qr_generated_at: null,
        qr_invalidated_at: null,
        expires_at: null,
        transaction_date: null,
        submitted_at: null,
        verified_at: params[6],
        rejection_reason: null,
        created_at: new Date().toISOString(),
      };
      state.payments.push(pay);
      return { rows: [pay], rowCount: 1 };
    }

    if (s.startsWith('INSERT INTO audit_logs')) {
      const row = {
        id: crypto.randomUUID(),
        registration_id: params[1],
        action: params[2],
        entity_type: params[3],
        entity_id: params[4],
        new_value: params[6] ? JSON.parse(params[6]) : null,
      };
      state.auditLogs.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (s.includes('FROM registrations r LEFT JOIN payments p ON p.registration_id = r.id') || s.startsWith('SELECT id, registration_number, access_token_hash FROM registrations')) {
      const t = params[0];
      const hit = state.registrations.find((r) => r.registration_number === t || r.id === t);
      if (hit) return { rows: [hit], rowCount: 1 };
      const pay = state.payments.find((p) => p.payment_reference === t || p.id === t);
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
      return { rows: [{ total: state.payments.filter((p) => p.registration_id === params[0]).length }], rowCount: 1 };
    }

    if (s.startsWith('UPDATE payments SET upi_uri = $2')) {
      const pay = state.payments.find((p) => p.id === params[0]);
      if (!pay) return { rows: [], rowCount: 0 };
      pay.upi_uri = params[1];
      pay.qr_generated_at = params[2];
      pay.expires_at = params[3];
      return { rows: [pay], rowCount: 1 };
    }

    if (s.includes('FROM payments WHERE upi_transaction_id = $1')) {
      const hit = state.payments.find(
        (p) => p.upi_transaction_id === params[0] && (p.payment_status === 'SUBMITTED' || p.payment_status === 'VERIFIED') && p.id !== params[1],
      );
      return { rows: hit ? [hit] : [], rowCount: hit ? 1 : 0 };
    }

    if (s.startsWith('UPDATE payments SET upi_transaction_id = $2')) {
      const pay = state.payments.find((p) => p.id === params[0] && p.payment_status === 'PENDING');
      if (!pay) return { rows: [], rowCount: 0 };
      pay.upi_transaction_id = params[1];
      pay.submitted_amount = params[2];
      pay.transaction_date = params[3];
      pay.payment_app = params[4] || null;
      pay.payment_status = 'SUBMITTED';
      pay.qr_invalidated_at = new Date().toISOString();
      pay.expires_at = new Date().toISOString();
      pay.submitted_at = new Date().toISOString();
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
        return p.id === id || p.payment_reference === id || reg?.id === id || reg?.registration_number === id;
      });
      const latest = matches[matches.length - 1];
      if (!latest) return { rows: [], rowCount: 0 };
      const reg = state.registrations.find((r) => r.id === latest.registration_id);
      return { rows: [{ ...latest, registration_number: reg.registration_number, registration_status: reg.registration_status, total_amount: reg.total_amount }], rowCount: 1 };
    }

    if (s.includes('FROM registrations r JOIN users u ON u.id = r.user_id JOIN events e')) {
      const r = state.registrations.find((x) => x.id === params[0]);
      if (!r) return { rows: [], rowCount: 0 };
      const u = state.users.get(r.user_id);
      const e = state.events.get(r.event_id);
      const t = r.team_id ? state.teams.get(r.team_id) : null;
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
            hall_ticket_path: r.hall_ticket_path,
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
            team_name: t?.team_name || null,
            payment_id: p.id || null,
            payment_reference: p.payment_reference || null,
            upi_transaction_id: p.upi_transaction_id || null,
            expected_amount: p.expected_amount ?? null,
            submitted_amount: p.submitted_amount ?? null,
            payment_method: p.payment_method || null,
            payment_app: p.payment_app || null,
            latest_payment_status: p.payment_status || null,
            upi_uri: p.upi_uri || null,
            qr_generated_at: p.qr_generated_at || null,
            qr_invalidated_at: p.qr_invalidated_at || null,
            expires_at: p.expires_at || null,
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

    if (s.startsWith('SELECT id, user_id, member_name, member_role')) {
      return { rows: state.teamMembers.filter((m) => m.team_id === params[0]), rowCount: 0 };
    }

    throw new Error(`Unexpected SQL in Phase 10 mock pool: ${s}`);
  }

  return {
    state,
    query,
    async connect() {
      return { query, release() {} };
    },
  };
}

test('006 migration exists and registration number format builds clean <=29-char IDs', async () => {
  const sql = await fs.readFile(migration006File, 'utf8');
  assert.ok(sql.includes('qr_invalidated_at'));
  assert.ok(sql.includes('payment_app'));

  const soloId = buildHumanRegistrationNumber({
    eventName: 'Hackathon',
    teamName: '',
    fullName: 'Himan Kashyap',
  });
  assert.match(soloId, /^EZ27-HACKATHON-HIMANKASH-[0-9A-F]{4}$/);
  assert.ok(soloId.length <= 29);

  const teamId = buildHumanRegistrationNumber({
    eventName: 'Volleyball',
    teamName: 'NE Titans',
    fullName: 'Rahul Sharma',
  });
  assert.match(teamId, /^EZ27-VOLLEYBALL-NETITANS-[0-9A-F]{4}$/);
  assert.ok(teamId.length <= 29);

  const upiUri = buildUpiUri({
    payeeUpiId: '9394692830@okbizaxis',
    payeeName: 'ESPLENDIDEZ 27',
    amount: 300,
    paymentReference: `${soloId}-1`,
    transactionNote: `ESPLENDIDEZ 27 ${soloId}`,
  });
  assert.equal(new URL(upiUri).searchParams.get('pn'), 'ESPLENDIDEZ 27');
});

test('Multi-event same user, cross-event duplicate UTR blocking, QR invalidation, dummy UTR block, Redis cache & CAPTCHA', async () => {
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
  });
  assert.equal(config.payeeName, 'ESPLENDIDEZ 27');

  const pool = createPhase10MockPool();
  const fakeRedis = createFakeRedisClient();
  const cacheService = createCacheService({ redisClient: fakeRedis });
  const adminId = crypto.randomUUID();
  pool.state.admins.set(adminId, {
    id: adminId,
    name: 'Admin',
    username: 'organiser',
    email: 'admin@test.in',
    role: ADMIN_ROLES.SUPER_ADMIN,
    is_active: true,
  });
  const adminToken = signAdminJwt(pool.state.admins.get(adminId), config);

  const { server } = await createServer({
    config,
    pool,
    runBootstrap: false,
    cacheService,
    minUtrSubmitDelayMs: 5000,
    captchaOptions: { forceEnable: true },
  });
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const call = async (method, urlPath, body, token = '') => {
      const r = await fetch(`${base}/${urlPath}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      return { status: r.status, headers: r.headers, body: await r.json() };
    };

    const solveCaptcha = async () => {
      const challengeRes = await call('GET', 'captcha/challenge');
      assert.equal(challengeRes.status, 200);
      assert.ok(challengeRes.body.image_data_url.startsWith('data:image/svg+xml;base64,'));
      const svgXml = Buffer.from(
        challengeRes.body.image_data_url.split(',')[1],
        'base64',
      ).toString('utf8');
      const answer = Array.from(svgXml.matchAll(/<text[^>]*>([A-Z0-9])<\/text>/g))
        .map((m) => m[1])
        .join('');
      return { captcha_id: challengeRes.body.captcha_id, captcha_answer: answer };
    };

    // 1. Redis Cache-Aside test on /api/events + /api/health status
    const healthRes = await call('GET', 'health');
    assert.equal(healthRes.body.cache.backend, 'redis');

    const ev1 = await call('GET', 'events');
    assert.equal(ev1.status, 200);
    assert.equal(ev1.headers.get('x-cache'), 'MISS');
    assert.equal(pool.state.eventQueryCount, 1);

    const ev2 = await call('GET', 'events');
    assert.equal(ev2.status, 200);
    assert.equal(ev2.headers.get('x-cache'), 'HIT');
    assert.equal(pool.state.eventQueryCount, 1);

    const patchEv = await call(
      'PATCH',
      'admin/events/23',
      { fee: 999, group_fee: 0, per_member: false, min_size: 1, max_size: 1, enabled: 1 },
      adminToken,
    );
    assert.equal(patchEv.status, 200);
    const evAfterInvalidate = await call('GET', 'events');
    assert.equal(evAfterInvalidate.headers.get('x-cache'), 'MISS');
    assert.equal(pool.state.eventQueryCount, 2);

    // Restore Chess fee back to 300 via PATCH (bypassing mock update hardcode on next check cleanly)
    pool.state.events.get(23).registration_fee = 300;
    await cacheService.delPrefix('events:');

    // 2. CAPTCHA enforcement: missing / wrong / replay blocked
    const noCaptcha = await call('POST', 'registrations', {
      event_id: 23,
      full_name: 'Himan Kashyap',
      email: 'himan@test.in',
      phone_number: '9876543210',
      college_name: 'USTM',
    });
    assert.equal(noCaptcha.status, 400);

    const badCaptcha = await call('GET', 'captcha/challenge');
    const wrongCapSubmit = await call('POST', 'registrations', {
      event_id: 23,
      full_name: 'Himan Kashyap',
      email: 'himan@test.in',
      phone_number: '9876543210',
      college_name: 'USTM',
      captcha_id: badCaptcha.body.captcha_id,
      captcha_answer: 'WRONG',
    });
    assert.equal(wrongCapSubmit.status, 400);

    // Pre-verify endpoint rejects wrong guesses, returns mismatch flag + inline next_challenge, and blocks replay
    const preBad = await call('GET', 'captcha/challenge');
    const preBadRes = await call('POST', 'captcha/verify', {
      captcha_id: preBad.body.captcha_id,
      captcha_answer: 'WRONG',
    });
    assert.equal(preBadRes.status, 400);
    assert.equal(preBadRes.body.details?.captcha_mismatch, true);
    assert.ok(preBadRes.body.details?.next_challenge?.captcha_id);
    assert.ok(
      preBadRes.body.details?.next_challenge?.image_data_url?.startsWith('data:image/svg+xml;base64,'),
    );

    // Single user CAN register for two DIFFERENT events using same email + phone!
    const cap1 = await solveCaptcha();
    const preGoodRes = await call('POST', 'captcha/verify', cap1);
    assert.equal(preGoodRes.status, 200);
    assert.equal(preGoodRes.body.verified, true);
    const regEvent1 = await call('POST', 'registrations', {
      event_id: 23, // Chess
      full_name: 'Himan Kashyap',
      email: 'himan@test.in',
      phone_number: '9876543210',
      college_name: 'USTM',
      ...cap1,
    });
    assert.equal(regEvent1.status, 201);
    assert.match(regEvent1.body.registration_number, /^EZ27-CHESS-HIMANKASHYA-[0-9A-F]{4}$/);

    // Same captcha cannot be replayed on a second request
    const replayCap = await call('POST', 'registrations', {
      event_id: 17, // Quiz
      full_name: 'Himan Kashyap',
      email: 'himan@test.in',
      phone_number: '9876543210',
      college_name: 'USTM',
      ...cap1,
    });
    assert.equal(replayCap.status, 400);

    // Same user joining second event (Quiz) with fresh CAPTCHA MUST succeed
    const cap2 = await solveCaptcha();
    const regEvent2 = await call('POST', 'registrations', {
      event_id: 17, // Quiz ₹350
      full_name: 'Himan Kashyap',
      email: 'himan@test.in',
      phone_number: '9876543210',
      college_name: 'USTM',
      ...cap2,
    });
    assert.equal(regEvent2.status, 201);
    assert.match(regEvent2.body.registration_number, /^EZ27-QUIZ-HIMANKASHYA-[0-9A-F]{4}$/);

    // Same user joining SAME event again fails with clear 409
    const capDupEvent = await solveCaptcha();
    const dupSameEvent = await call('POST', 'registrations', {
      event_id: 17,
      full_name: 'Himan Kashyap',
      email: 'himan@test.in',
      phone_number: '9876543210',
      college_name: 'USTM',
      ...capDupEvent,
    });
    assert.equal(dupSameEvent.status, 409);

    // 3. Payment QR, minimum scan wait, dummy UTR block, invalidation & cross-event duplicate UTR block
    const qr1 = await call('POST', 'payments/generate-qr', { registration_id: regEvent1.body.registration_number }, regEvent1.body.access_token);
    const qr2 = await call('POST', 'payments/generate-qr', { registration_id: regEvent2.body.registration_number }, regEvent2.body.access_token);
    assert.equal(qr1.status, 200);
    assert.equal(qr1.body.payee_name, 'ESPLENDIDEZ 27');
    assert.equal(qr1.body.qr_valid, true);

    // Instant UTR submission (< 5s minUtrSubmitDelayMs) blocked
    const capTooFast = await solveCaptcha();
    const tooFastRes = await call(
      'POST',
      `registrations/${regEvent1.body.registration_number}/submit-payment`,
      {
        upi_transaction_id: '718293045612',
        submitted_amount: 300,
        payment_app: 'Google Pay',
        confirmed_payment: true,
        ...capTooFast,
      },
      regEvent1.body.access_token,
    );
    assert.equal(tooFastRes.status, 400);

    // Simulate scan time elapsed > 5s on both QRs
    pool.state.payments[0].qr_generated_at = new Date(Date.now() - 15000).toISOString();
    pool.state.payments[1].qr_generated_at = new Date(Date.now() - 15000).toISOString();

    // Dummy repeating UTR rejected cleanly
    const capDummy = await solveCaptcha();
    const dummyRes = await call(
      'POST',
      `registrations/${regEvent1.body.registration_number}/submit-payment`,
      {
        upi_transaction_id: '111111111111',
        submitted_amount: 300,
        confirmed_payment: true,
        ...capDummy,
      },
      regEvent1.body.access_token,
    );
    assert.equal(dummyRes.status, 400);

    // Valid Event 1 UTR submission invalidates QR & locks checkout
    const capValid1 = await solveCaptcha();
    const submit1 = await call(
      'POST',
      `registrations/${regEvent1.body.registration_number}/submit-payment`,
      {
        payment_reference: qr1.body.payment_reference,
        upi_transaction_id: '718293045612',
        submitted_amount: 300,
        payment_app: 'Google Pay',
        confirmed_payment: true,
        ...capValid1,
      },
      regEvent1.body.access_token,
    );
    assert.equal(submit1.status, 200);
    assert.equal(submit1.body.payment_summary.qr_valid, false);
    assert.equal(submit1.body.payment_summary.checkout_completed, true);
    assert.ok(submit1.body.payment_summary.qr_invalidated_at);

    // Status now hides QR image & UPI URI so double scan is impossible; generate-qr returns 409
    const payStatus1 = await call('GET', `payments/${qr1.body.payment_reference}/status`, undefined, regEvent1.body.access_token);
    assert.equal(payStatus1.body.qr_valid, false);
    assert.equal(payStatus1.body.qr_data_url, null);
    assert.equal(payStatus1.body.upi_uri, null);

    const regenLocked = await call('POST', 'payments/generate-qr', { registration_id: regEvent1.body.registration_number }, regEvent1.body.access_token);
    assert.equal(regenLocked.status, 409);

    // Event 2 pasting the EXACT SAME UTR from Event 1 is blocked (409) & logged in audit_logs!
    const capCrossDup = await solveCaptcha();
    const crossEventDup = await call(
      'POST',
      `registrations/${regEvent2.body.registration_number}/submit-payment`,
      {
        payment_reference: qr2.body.payment_reference,
        upi_transaction_id: '718293045612',
        submitted_amount: 350,
        payment_app: 'PhonePe',
        confirmed_payment: true,
        ...capCrossDup,
      },
      regEvent2.body.access_token,
    );
    assert.equal(crossEventDup.status, 409);
    assert.ok(pool.state.auditLogs.some((l) => l.action === 'DUPLICATE_UTR_BLOCKED'));
  } finally {
    await cacheService.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
