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

function createPhase8MockPool() {
  const state = {
    events: FEST_EVENTS_CATALOG.map((e) => ({ ...e })),
    users: [],
    teams: [],
    teamMembers: [],
    registrations: [],
    payments: [],
    auditLogs: [],
    admins: [],
    ticketSeq: 0,
  };

  async function query(sql, params = []) {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s === 'BEGIN' || s === 'COMMIT' || s === 'ROLLBACK') return { rows: [], rowCount: 0 };
    if (s.startsWith('SELECT pg_advisory_xact_lock')) return { rows: [{}], rowCount: 1 };
    if (s === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };

    if (s.startsWith('SELECT id, name, username, email, password_hash, role, is_active, created_at FROM admins')) {
      const id = String(params[0]).trim();
      const adm = state.admins.find((a) => a.email.toLowerCase() === id.toLowerCase() || a.username === id);
      return { rows: adm ? [adm] : [], rowCount: adm ? 1 : 0 };
    }
    if (s.startsWith('SELECT id, name, username, email, role, is_active, created_at FROM admins WHERE id = $1')) {
      const adm = state.admins.find((a) => a.id === params[0]);
      return { rows: adm ? [adm] : [], rowCount: adm ? 1 : 0 };
    }
    if (s.startsWith('SELECT 1 FROM revoked_tokens WHERE jti = $1')) {
      return { rows: [], rowCount: 0 };
    }

    if (s.includes('FROM registrations;') && s.includes('total_live_registrations')) {
      const live = state.registrations.filter((r) => !r.is_test);
      return {
        rows: [
          {
            total_live_registrations: live.length,
            test_registrations: state.registrations.filter((r) => r.is_test).length,
            total_registrations: state.registrations.length,
            confirmed_registrations: live.filter((r) => r.registration_status === 'CONFIRMED').length,
            pending_payments: live.filter((r) => r.registration_status === 'PENDING_PAYMENT').length,
            pending_verification: live.filter((r) => r.registration_status === 'PENDING_VERIFICATION').length,
            verified_payments: live.filter((r) => r.payment_status === 'VERIFIED').length,
            rejected_payments: live.filter((r) => r.payment_status === 'REJECTED').length,
            refunded_payments: live.filter((r) => r.payment_status === 'REFUNDED').length,
            hall_tickets_issued: live.filter((r) => r.hall_ticket_number).length,
            total_expected_collection: live
              .filter((r) => r.registration_status !== 'CANCELLED' && r.registration_status !== 'REJECTED')
              .reduce((sum, r) => sum + Number(r.total_amount), 0),
            total_verified_collection: live
              .filter((r) => r.registration_status === 'CONFIRMED')
              .reduce((sum, r) => sum + Number(r.total_amount), 0),
          },
        ],
        rowCount: 1,
      };
    }

    if (s.includes('FROM events e LEFT JOIN registrations r')) {
      const rows = state.events.map((e) => {
        const liveRegs = state.registrations.filter((r) => r.event_id === e.id && !r.is_test);
        return {
          ...e,
          event_id: e.id,
          total_registrations: liveRegs.length,
          confirmed_registrations: liveRegs.filter((r) => r.registration_status === 'CONFIRMED').length,
          pending_verification: liveRegs.filter((r) => r.registration_status === 'PENDING_VERIFICATION').length,
          pending_payment: liveRegs.filter((r) => r.registration_status === 'PENDING_PAYMENT').length,
          verified_collection: liveRegs
            .filter((r) => r.registration_status === 'CONFIRMED')
            .reduce((sum, r) => sum + Number(r.total_amount), 0),
        };
      });
      return { rows, rowCount: rows.length };
    }

    if (s.includes('SELECT COUNT(*)::int AS total FROM registrations r JOIN users u')) {
      const matched = filterRegRows(state, s, params);
      return { rows: [{ total: matched.length }], rowCount: 1 };
    }

    if (s.includes('r.id AS registration_uuid') && s.includes('COALESCE(tm_agg.team_member_count')) {
      const hasLimit = s.includes('LIMIT $');
      const filterParams = hasLimit ? params.slice(0, -2) : params;
      const limit = hasLimit ? Number(params[params.length - 2]) : null;
      const offset = hasLimit ? Number(params[params.length - 1]) : 0;
      const matched = filterRegRows(state, s, filterParams);
      const paged = limit !== null ? matched.slice(offset, offset + limit) : matched;
      return { rows: paged.map((r) => hydrateRegRow(state, r)), rowCount: paged.length };
    }

    if (s.includes('FROM audit_logs a LEFT JOIN admins adm')) {
      const hasRegFilter = s.includes('WHERE a.registration_id = $1');
      const logs = hasRegFilter
        ? state.auditLogs.filter((l) => l.registration_id === params[0])
        : state.auditLogs;
      return {
        rows: logs.slice(0, Number(params[params.length - 1]) || 100),
        rowCount: logs.length,
      };
    }

    if (s.startsWith('SELECT * FROM events ORDER BY id ASC')) {
      return { rows: [...state.events].sort((a, b) => a.id - b.id), rowCount: state.events.length };
    }
    if (s.startsWith('SELECT * FROM events WHERE id = $1')) {
      const ev = state.events.find((e) => e.id === Number(params[0]));
      return { rows: ev ? [ev] : [], rowCount: ev ? 1 : 0 };
    }
    if (s.startsWith('SELECT COALESCE(MAX(id), 30)::int AS max_id FROM events')) {
      const maxId = state.events.reduce((m, e) => Math.max(m, e.id), 30);
      return { rows: [{ max_id: maxId }], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO events')) {
      const ev = {
        id: params[0],
        event_code: params[1],
        event_name: params[2],
        event_description: params[3],
        event_category: params[4],
        registration_fee: params[5],
        group_fee: params[6],
        per_member: params[7],
        registration_type: params[8],
        min_team_size: params[9],
        maximum_team_size: params[10],
        registration_status: params[11],
      };
      state.events.push(ev);
      return { rows: [ev], rowCount: 1 };
    }
    if (s.startsWith('UPDATE events SET registration_fee = $2')) {
      const ev = state.events.find((e) => e.id === Number(params[0]));
      if (!ev) return { rows: [], rowCount: 0 };
      Object.assign(ev, {
        registration_fee: params[1],
        group_fee: params[2],
        per_member: params[3],
        min_team_size: params[4],
        maximum_team_size: params[5],
        registration_type: params[6],
        registration_status: params[7],
      });
      return { rows: [ev], rowCount: 1 };
    }

    if (s.startsWith('SELECT id, name, username, email, role, is_active, created_at, updated_at FROM admins')) {
      return { rows: [...state.admins], rowCount: state.admins.length };
    }
    if (s.startsWith('INSERT INTO admins')) {
      if (state.admins.some((a) => a.email === String(params[2]).toLowerCase())) {
        const err = new Error('dup');
        err.code = '23505';
        throw err;
      }
      const adm = {
        id: crypto.randomUUID(),
        name: params[0],
        username: params[1],
        email: String(params[2]).toLowerCase(),
        password_hash: params[3],
        role: params[4],
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.admins.push(adm);
      return { rows: [adm], rowCount: 1 };
    }
    if (s === 'SELECT * FROM admins WHERE id = $1 FOR UPDATE') {
      const adm = state.admins.find((a) => a.id === params[0]);
      return { rows: adm ? [adm] : [], rowCount: adm ? 1 : 0 };
    }
    if (s.includes("WHERE role = 'SUPER_ADMIN' AND is_active = TRUE AND id <> $1")) {
      const total = state.admins.filter(
        (a) => a.role === 'SUPER_ADMIN' && a.is_active && a.id !== params[0],
      ).length;
      return { rows: [{ total }], rowCount: 1 };
    }
    if (s.startsWith('UPDATE admins SET')) {
      const adm = state.admins.find((a) => a.id === params[0]);
      if (!adm) return { rows: [], rowCount: 0 };
      if (params[1] !== null) adm.name = params[1];
      if (params[2] !== null) adm.role = params[2];
      if (params[3] !== null) adm.is_active = params[3];
      if (params[4] !== null) adm.password_hash = params[4];
      return { rows: [adm], rowCount: 1 };
    }

    if (s.includes('FROM registrations r LEFT JOIN payments p ON p.registration_id = r.id') || s.startsWith('SELECT id, registration_number, access_token_hash FROM registrations')) {
      const t = params[0];
      const byReg = state.registrations.find((r) => r.registration_number === t || r.id === t);
      return { rows: byReg ? [byReg] : [], rowCount: byReg ? 1 : 0 };
    }
    if (s.startsWith('SELECT id, registration_number, is_test, registration_status FROM registrations')) {
      const r = state.registrations.find((x) => x.id === params[0]);
      return { rows: r ? [r] : [], rowCount: r ? 1 : 0 };
    }
    if (s.startsWith('SELECT id, registration_number, team_id, hall_ticket_path FROM registrations')) {
      const r = state.registrations.find((x) => x.id === params[0]);
      return { rows: r ? [r] : [], rowCount: r ? 1 : 0 };
    }
    if (s.startsWith('DELETE FROM audit_logs WHERE registration_id = $1')) {
      state.auditLogs = state.auditLogs.filter((l) => l.registration_id !== params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('DELETE FROM payments WHERE registration_id = $1')) {
      state.payments = state.payments.filter((p) => p.registration_id !== params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('DELETE FROM registrations WHERE id = $1')) {
      state.registrations = state.registrations.filter((r) => r.id !== params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (s.includes('FROM registrations WHERE is_test = TRUE')) {
      const list = state.registrations.filter(
        (r) =>
          r.is_test ||
          r.registration_status === 'CANCELLED' ||
          r.registration_status === 'REJECTED' ||
          r.payment_status === 'REJECTED',
      );
      return { rows: list, rowCount: list.length };
    }

    if (s.includes('FROM registrations r JOIN users u ON u.id = r.user_id JOIN events e')) {
      const r = state.registrations.find((x) => x.id === params[0]);
      return { rows: r ? [hydrateRegRow(state, r)] : [], rowCount: r ? 1 : 0 };
    }

    if (s.includes('FROM registrations r JOIN users u ON u.id = r.user_id WHERE r.event_id = $1')) {
      return { rows: [], rowCount: 0 };
    }
    if (s.startsWith('INSERT INTO users')) {
      const u = {
        id: crypto.randomUUID(),
        full_name: params[0],
        email: String(params[1]).toLowerCase(),
        phone_number: params[2],
        college_name: params[3],
        course: params[4],
        state: params[5],
        city: params[6],
      };
      state.users.push(u);
      return { rows: [u], rowCount: 1 };
    }
    if (s.startsWith("SELECT nextval('hall_ticket_seq')")) {
      state.ticketSeq += 1;
      return { rows: [{ seq_no: String(state.ticketSeq) }], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO registrations')) {
      const r = {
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
      state.registrations.push(r);
      return { rows: [r], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO payments')) {
      const p = {
        id: crypto.randomUUID(),
        registration_id: params[0],
        payment_reference: params[1],
        upi_transaction_id: null,
        expected_amount: params[2],
        submitted_amount: params[3],
        payment_method: params[4],
        payment_status: params[5],
        rejection_reason: null,
        created_at: new Date().toISOString(),
      };
      state.payments.push(p);
      return { rows: [p], rowCount: 1 };
    }
    if (s.startsWith('UPDATE registrations SET hall_ticket_path = $2')) {
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO audit_logs')) {
      const row = {
        id: crypto.randomUUID(),
        admin_id: params[0] || null,
        registration_id: params[1] || null,
        action: params[2] || params[1],
        new_value: {},
        at: new Date().toISOString(),
      };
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

function hydrateRegRow(state, r) {
  const u = state.users.find((x) => x.id === r.user_id);
  const e = state.events.find((x) => x.id === r.event_id);
  const p = state.payments.filter((x) => x.registration_id === r.id).slice(-1)[0] || {};
  return {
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
    team_name: null,
    team_size: 1,
    extra_members: '',
    payment_id: p.id || null,
    payment_reference: p.payment_reference || null,
    upi_transaction_id: p.upi_transaction_id || null,
    expected_amount: p.expected_amount ?? null,
    submitted_amount: p.submitted_amount ?? null,
    payment_method: p.payment_method || null,
    latest_payment_status: p.payment_status || null,
    upi_uri: null,
    transaction_date: null,
    payment_submitted_at: null,
    payment_verified_at: null,
    rejection_reason: p.rejection_reason || null,
    payment_created_at: p.created_at || null,
  };
}

function filterRegRows(state, s, params) {
  let idx = 0;
  let rows = [...state.registrations];
  if (s.includes('r.is_test = FALSE')) rows = rows.filter((r) => !r.is_test);
  else if (s.includes('r.is_test = TRUE')) rows = rows.filter((r) => r.is_test);

  if (s.includes('r.event_id = $')) {
    const eid = Number(params[idx++]);
    rows = rows.filter((r) => r.event_id === eid);
  } else if (s.includes('UPPER(e.event_code) = $')) {
    const code = String(params[idx++]);
    rows = rows.filter((r) => state.events.find((e) => e.id === r.event_id)?.event_code === code);
  }
  if (s.includes('r.registration_status = $')) {
    const rs = params[idx++];
    rows = rows.filter((r) => r.registration_status === rs);
  }
  if (s.includes('COALESCE(p.payment_status, r.payment_status) = $')) {
    const ps = params[idx++];
    rows = rows.filter((r) => {
      const p = state.payments.filter((x) => x.registration_id === r.id).slice(-1)[0];
      return (p?.payment_status || r.payment_status) === ps;
    });
  }
  if (s.includes('LIKE $')) {
    const q = String(params[params.length - 1]).replace(/%/g, '').toLowerCase();
    rows = rows.filter((r) => {
      const u = state.users.find((x) => x.id === r.user_id);
      return `${r.registration_number} ${u.full_name} ${u.email}`.toLowerCase().includes(q);
    });
  }
  return rows;
}

test('Phase 8 admin dashboard KPIs, paginated filters, CSV export, event CRUD, admin RBAC & cleanup', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ez27-p8-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
    HALL_TICKET_DIR: path.join(tmpDir, 'tickets'),
  });
  const pool = createPhase8MockPool();
  const pwHash = await hashPassword('StrongPass@2027');

  const superId = crypto.randomUUID();
  const verifierId = crypto.randomUUID();
  pool.state.admins.push(
    {
      id: superId,
      name: 'Super Admin',
      username: 'organiser',
      email: 'super@test.local',
      password_hash: pwHash,
      role: ADMIN_ROLES.SUPER_ADMIN,
      is_active: true,
      created_at: new Date().toISOString(),
    },
    {
      id: verifierId,
      name: 'Verifier',
      username: 'verifier',
      email: 'verifier@test.local',
      password_hash: pwHash,
      role: ADMIN_ROLES.PAYMENT_VERIFIER,
      is_active: true,
      created_at: new Date().toISOString(),
    },
  );

  const { server, emailService } = await createServer({
    config,
    pool,
    runBootstrap: false,
    emailOptions: { outboxDir: path.join(tmpDir, 'outbox') },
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
      const ct = r.headers.get('content-type') || '';
      return {
        status: r.status,
        body: ct.includes('json') ? await r.json() : await r.text(),
      };
    };

    // Unauthenticated guard
    assert.equal((await call('GET', 'admin/dashboard')).status, 401);
    assert.equal((await call('GET', 'admin/registrations/export')).status, 401);

    const superToken = (await call('POST', 'admin/login', { user: 'organiser', password: 'StrongPass@2027' })).body.token;
    const verifierToken = (await call('POST', 'admin/login', { user: 'verifier', password: 'StrongPass@2027' })).body.token;

    // Seed registrations via POST /registrations (1 free, 1 paid, 1 test with formula char)
    await call('POST', 'registrations', {
      event_id: 10, // Free BGMI
      full_name: 'BGMI Winner',
      email: 'bgmi@test.in',
      phone_number: '9876541001',
      college_name: 'USTM',
    });
    const paidReg = (
      await call('POST', 'registrations', {
        event_id: 13, // TECH-01 Coding 300
        full_name: 'Code Master',
        email: 'coder@test.in',
        phone_number: '9876541002',
        college_name: 'USTM',
      })
    ).body;
    const formulaTestReg = (
      await call('POST', 'registrations', {
        event_id: 29, // TEST-01 ₹1
        full_name: '=SUM(A1)',
        email: 'test@test.in',
        phone_number: '9876541003',
        college_name: 'USTM',
      })
    ).body;

    // 1. Dashboard KPIs & event stats
    const dash = await call('GET', 'admin/dashboard', undefined, superToken);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.stats.total_live_registrations, 2);
    assert.equal(dash.body.stats.confirmed_registrations, 1);
    assert.equal(dash.body.stats.pending_payments, 1);
    assert.equal(dash.body.stats.test_registrations, 1);
    assert.equal(dash.body.stats.total_expected_collection, 300);

    // 2. Paginated / filterable registrations + detail timeline
    const page1 = await call('GET', 'admin/registrations?page=1&limit=2', undefined, superToken);
    assert.equal(page1.status, 200);
    assert.equal(page1.body.items.length, 2);
    assert.equal(page1.body.total, 3);
    assert.equal(page1.body.total_pages, 2);

    const searchTech = await call('GET', 'admin/registrations?search=coder@test.in', undefined, superToken);
    assert.equal(searchTech.body.total, 1);
    assert.equal(searchTech.body.items[0].event_code, 'TECH-01');

    const regDetail = await call('GET', `admin/registrations/${paidReg.registration_number}`, undefined, superToken);
    assert.equal(regDetail.status, 200);
    assert.ok(Array.isArray(regDetail.body.audit_timeline));

    // 3. CSV Export escapes spreadsheet formulas cleanly
    const csvRes = await call('GET', 'admin/registrations/export', undefined, superToken);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.body.includes(`"'=SUM(A1)"`));
    assert.ok(csvRes.body.includes('TECH-01'));

    // 4. Event creation (auto event_code TECH-08) & update (RBAC enforced)
    assert.equal(
      (await call('POST', 'admin/events', { event_name: 'Hack', event_category: 'Technical', registration_fee: 200 }, verifierToken)).status,
      403,
    );
    const createdEv = await call(
      'POST',
      'admin/events',
      { event_name: 'Drone Race', event_category: 'Technical', registration_fee: 450, maximum_team_size: 4 },
      superToken,
    );
    assert.equal(createdEv.status, 201);
    assert.equal(createdEv.body.event_code, 'TECH-08');

    const updEv = await call(
      'PATCH',
      `admin/events/${createdEv.body.id}`,
      { registration_fee: 500, min_team_size: 1, maximum_team_size: 4, registration_status: 'CLOSED' },
      superToken,
    );
    assert.equal(updEv.status, 200);
    assert.equal(updEv.body.registration_fee, 500);
    assert.equal(updEv.body.registration_status, 'CLOSED');

    // 5. Role-based Admin Management (SUPER_ADMIN only, blocks self-deactivation, omits password_hash)
    assert.equal((await call('GET', 'admin/admins', undefined, verifierToken)).status, 403);
    const adminList = await call('GET', 'admin/admins', undefined, superToken);
    assert.equal(adminList.status, 200);
    assert.equal(adminList.body[0].password_hash, undefined);

    const selfDeact = await call('PATCH', `admin/admins/${superId}`, { is_active: false }, superToken);
    assert.equal(selfDeact.status, 400);

    const newMgr = await call(
      'POST',
      'admin/admins',
      {
        name: 'New Desk Lead',
        email: 'desk@test.local',
        password: 'DeskStrongPassword@2027',
        role: 'REGISTRATION_MANAGER',
      },
      superToken,
    );
    assert.equal(newMgr.status, 201);
    assert.equal(newMgr.body.role, 'REGISTRATION_MANAGER');

    // 6. Delete test run & cleanup
    assert.equal((await call('DELETE', `admin/registrations/${formulaTestReg.registration_number}`, undefined, verifierToken)).status, 403);
    const delTest = await call('DELETE', `admin/registrations/${formulaTestReg.registration_number}`, undefined, superToken);
    assert.equal(delTest.status, 200);
    assert.equal(pool.state.registrations.some((r) => r.registration_number === formulaTestReg.registration_number), false);
  } finally {
    await emailService.flushPending();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
