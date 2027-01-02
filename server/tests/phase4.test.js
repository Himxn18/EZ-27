import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServer } from '../index.js';
import { loadConfig } from '../src/config/env.js';
import { FEST_EVENTS_CATALOG } from '../src/config/eventsCatalog.js';
import { parseRegistrationInput } from '../src/schemas/registrationSchema.js';
import { ADMIN_ROLES, signAdminJwt } from '../src/utils/security.js';

function createInMemoryPgPool() {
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
    if (s.startsWith('SELECT * FROM events ORDER BY id ASC')) {
      return { rows: Array.from(state.events.values()), rowCount: state.events.size };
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
        if (r.registration_status === 'CANCELLED' || r.registration_status === 'REJECTED') return false;
        const u = state.users.get(r.user_id);
        return u && (u.email.toLowerCase() === String(email).toLowerCase() || u.phone_number === phone);
      });
      return {
        rows: hit ? [{ id: hit.id, registration_number: hit.registration_number }] : [],
        rowCount: hit ? 1 : 0,
      };
    }

    if (s.startsWith('INSERT INTO users')) {
      const [full_name, email, phone_number, college_name, course, stateName, city] = params;
      const lower = String(email).toLowerCase();
      let user = Array.from(state.users.values()).find((u) => u.email === lower);
      if (user) {
        Object.assign(user, { full_name, phone_number, college_name, course, state: stateName, city });
      } else {
        user = {
          id: crypto.randomUUID(),
          full_name,
          email: lower,
          phone_number,
          college_name,
          course,
          state: stateName,
          city,
        };
        state.users.set(user.id, user);
      }
      return { rows: [user], rowCount: 1 };
    }

    if (s.startsWith('INSERT INTO teams')) {
      const team = {
        id: crypto.randomUUID(),
        team_name: params[0],
        team_leader_id: params[1],
        event_id: params[2],
      };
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
      const row = { id: crypto.randomUUID(), action: params[2], entity_id: params[4], idempotency_key: params[8] };
      if (row.idempotency_key && state.auditLogs.some((a) => a.idempotency_key === row.idempotency_key)) {
        return { rows: [], rowCount: 0 };
      }
      state.auditLogs.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (
      s.startsWith('SELECT id, registration_number, access_token_hash FROM registrations') ||
      s.includes('FROM registrations r LEFT JOIN payments p ON p.registration_id = r.id')
    ) {
      const hit = state.registrations.find(
        (r) => r.registration_number === params[0] || r.id === params[0],
      );
      if (hit) return { rows: [hit], rowCount: 1 };
      const pay = state.payments.find((p) => p.payment_reference === params[0] || p.id === params[0]);
      if (pay) {
        const owner = state.registrations.find((r) => r.id === pay.registration_id);
        return { rows: owner ? [owner] : [], rowCount: owner ? 1 : 0 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (s.startsWith('SELECT 1 FROM revoked_tokens WHERE jti = $1')) {
      return { rows: [], rowCount: 0 };
    }

    if (s.startsWith('SELECT id, name, username, email, role, is_active')) {
      const adm = state.admins.get(params[0]);
      return { rows: adm ? [adm] : [], rowCount: adm ? 1 : 0 };
    }

    if (s.includes('FROM team_members WHERE team_id = $1')) {
      const list = state.teamMembers.filter((m) => m.team_id === params[0]);
      return { rows: list, rowCount: list.length };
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

test('parseRegistrationInput normalizes REST and legacy frontend payloads and rejects bad fields', () => {
  const parsed = parseRegistrationInput({
    eventId: 13,
    name: 'Aarav Sharma',
    email: 'AARAV@USTM.AC.IN',
    mobile: '+91 98765 43210',
    college: 'USTM',
    course: 'B.Tech CSE',
    state: 'Meghalaya',
    city: 'Ri-Bhoi',
    team: 'ByteForce',
    members: ['Riya Das', ''],
  });
  assert.equal(parsed.event_id, 13);
  assert.equal(parsed.email, 'aarav@ustm.ac.in');
  assert.equal(parsed.phone_number, '9876543210');
  assert.deepEqual(parsed.team_members, ['Riya Das']);

  assert.throws(() => parseRegistrationInput({ event_id: 13, full_name: 'A', email: 'bad', phone_number: '12345', college_name: 'X' }));
});

test('Phase 4 registration endpoints enforce fees, team size, duplicates, free confirmation, and IDOR protection', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ez27-p4-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
    HALL_TICKET_DIR: path.join(tmpDir, 'tickets'),
  });
  const pool = createInMemoryPgPool();
  pool.state.events.set(999, {
    id: 999,
    event_code: 'TEST-99',
    event_name: 'Test Payment Check',
    event_category: 'General',
    event_description: 'Test-only fixture event',
    registration_fee: 1,
    group_fee: 0,
    per_member: false,
    registration_type: 'individual',
    min_team_size: 1,
    maximum_team_size: 1,
    registration_status: 'OPEN',
  });
  const adminId = crypto.randomUUID();
  pool.state.admins.set(adminId, {
    id: adminId,
    name: 'Super Admin',
    username: 'organiser',
    email: 'admin@test.local',
    role: ADMIN_ROLES.SUPER_ADMIN,
    is_active: true,
  });
  const adminJwt = signAdminJwt(pool.state.admins.get(adminId), config);

  const { server, emailService } = await createServer({ config, pool, runBootstrap: false });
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

    // 1. Closed event rejected
    pool.state.events.get(12).registration_status = 'CLOSED';
    const closedRes = await post('registrations', {
      event_id: 12,
      full_name: 'Rohan',
      email: 'rohan@test.in',
      phone_number: '9876543210',
      college_name: 'USTM',
    });
    assert.equal(closedRes.status, 400);

    // 2. Team size too small for Futsal (min 5)
    const smallTeam = await post('registrations', {
      event_id: 1,
      full_name: 'Captain',
      email: 'cap@test.in',
      phone_number: '9876543211',
      college_name: 'USTM',
      team_name: 'Strikers',
      team_members: ['P2', 'P3'],
    });
    assert.equal(smallTeam.status, 400);

    // 3. Valid Futsal team registration ignores client-tampered fee (`total_amount: 1`)
    const futsalOk = await post('registrations', {
      event_id: 1,
      full_name: 'Captain',
      email: 'cap@test.in',
      phone_number: '9876543211',
      college_name: 'USTM',
      course: 'B.Tech',
      state: 'Assam',
      city: 'Guwahati',
      team_name: 'Strikers',
      team_members: ['Player 2', 'Player 3', 'Player 4', 'Player 5'],
      total_amount: 1,
      fee: 0,
      registration_status: 'CONFIRMED',
    });
    assert.equal(futsalOk.status, 201);
    assert.equal(futsalOk.body.total_amount, 500);
    assert.equal(futsalOk.body.registration_status, 'PENDING_PAYMENT');
    assert.equal(futsalOk.body.payment.payment_status, 'PENDING');
    assert.equal(futsalOk.body.payment.payment_method, 'DYNAMIC_UPI_QR');
    assert.equal(futsalOk.body.team_details.members.length, 5);
    assert.ok(futsalOk.body.access_token);

    // 4. Duplicate registration check (same email or same phone for same event)
    const dupPhone = await post('registrations', {
      event_id: 1,
      full_name: 'Clone',
      email: 'other@test.in',
      phone_number: '9876543211',
      college_name: 'USTM',
      team_name: 'Clones',
      team_members: ['Mate 2', 'Mate 3', 'Mate 4', 'Mate 5'],
    });
    assert.equal(dupPhone.status, 409);

    // 5. IDOR checks on GET /api/registrations/:id
    const regNo = futsalOk.body.registration_number;
    assert.equal((await get(`registrations/${regNo}`)).status, 401);
    assert.equal((await get(`registrations/${regNo}`, 'wrong-token')).status, 403);
    const ownerView = await get(`registrations/${regNo}`, futsalOk.body.access_token);
    assert.equal(ownerView.status, 200);
    assert.equal(ownerView.body.team, 'Strikers');
    assert.equal((await get(`registrations/${regNo}`, adminJwt)).status, 200);

    // 6. Free event (BGMI = ₹0) auto-confirms with hall ticket sequence & FREE_ENTRY payment
    const freeRes = await post('register', {
      eventId: 10,
      name: 'Gamer One',
      email: 'gamer@test.in',
      mobile: '9876543212',
      college: 'USTM',
      course: 'BCA',
      state: 'Meghalaya',
      city: 'Shillong',
      team: 'ZeroLag',
      members: ['Teammate B'],
    });
    assert.equal(freeRes.status, 201);
    assert.equal(freeRes.body.total_amount, 0);
    assert.equal(freeRes.body.registration_status, 'CONFIRMED');
    assert.equal(freeRes.body.payment.payment_method, 'FREE_ENTRY');
    assert.match(freeRes.body.hall_ticket_number, /^EZ27-R\d{5}$/);

    // 7. Test-named event sets is_test = true and computes fee dynamically
    const testRes = await post('registrations', {
      event_id: 999,
      full_name: 'Tester',
      email: 'tester@test.in',
      phone_number: '9876543213',
      college_name: 'USTM',
    });
    assert.equal(testRes.status, 201);
    assert.equal(testRes.body.total_amount, 1);
    assert.equal(testRes.body.is_test, true);
  } finally {
    await emailService.flushPending();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
