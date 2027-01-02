import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config/env.js';
import { calculateEventFee, FEST_EVENTS_CATALOG } from '../src/config/eventsCatalog.js';
import { createServer } from '../index.js';
import {
  ADMIN_ROLES,
  csvCell,
  hashPassword,
  roleHasPermission,
  signAdminJwt,
  verifyAdminJwt,
  verifyPassword,
} from '../src/utils/security.js';

const migrationFile = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../migrations/001_initial_schema.sql',
);

test('001_initial_schema.sql defines all 8 tables, sequences, and fraud-prevention partial indexes', async () => {
  const sql = await fs.readFile(migrationFile, 'utf8');
  for (const table of [
    'CREATE TABLE IF NOT EXISTS users',
    'CREATE TABLE IF NOT EXISTS events',
    'CREATE TABLE IF NOT EXISTS teams',
    'CREATE TABLE IF NOT EXISTS team_members',
    'CREATE TABLE IF NOT EXISTS admins',
    'CREATE TABLE IF NOT EXISTS registrations',
    'CREATE TABLE IF NOT EXISTS payments',
    'CREATE TABLE IF NOT EXISTS audit_logs',
  ]) {
    assert.ok(sql.includes(table), `Missing DDL statement: ${table}`);
  }
  for (const partialIndex of [
    'uq_team_members_team_user',
    'uq_registrations_active_user_event',
    'uq_payments_active_utr',
    'uq_payments_one_verified_per_reg',
    'uq_payments_one_open_per_reg',
    'hall_ticket_seq',
  ]) {
    assert.ok(sql.includes(partialIndex), `Missing index/sequence: ${partialIndex}`);
  }
});

test('events catalog contains 26 fest events + Rs.1 test event and calculates fees accurately', () => {
  assert.equal(FEST_EVENTS_CATALOG.length, 27);

  const hackathon = FEST_EVENTS_CATALOG.find((e) => e.id === 13);
  assert.equal(hackathon.event_name, 'Hackathon');
  assert.equal(hackathon.maximum_team_size, 4);

  for (const [id, name] of [
    [31, 'Robo Soccer'],
    [32, 'Robo Sumo'],
    [33, 'LFR'],
  ]) {
    const roboEv = FEST_EVENTS_CATALOG.find((e) => e.id === id);
    assert.ok(roboEv);
    assert.equal(roboEv.event_name, name);
    assert.equal(roboEv.registration_fee, 400);
    assert.equal(roboEv.maximum_team_size, 4);
    assert.equal(calculateEventFee(roboEv, 4), 400);
  }

  const futsal = FEST_EVENTS_CATALOG.find((e) => e.id === 1);
  assert.equal(calculateEventFee(futsal, 6), 600);

  const dance = FEST_EVENTS_CATALOG.find((e) => e.id === 18);
  assert.equal(calculateEventFee(dance, 1), 400);
  assert.equal(calculateEventFee(dance, 5), 600);

  const goldenNight = FEST_EVENTS_CATALOG.find((e) => e.id === 28);
  assert.equal(calculateEventFee(goldenNight, 1), 150);
  assert.equal(calculateEventFee(goldenNight, 2), 200);

  const bgmi = FEST_EVENTS_CATALOG.find((e) => e.id === 10);
  assert.equal(calculateEventFee(bgmi, 4), 0);

  const testEv = FEST_EVENTS_CATALOG.find((e) => e.id === 29);
  assert.equal(calculateEventFee(testEv, 1), 1);
});

test('security utilities hash passwords, sign/verify role JWTs, and neutralize CSV formulas', async () => {
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
  });

  const hashed = await hashPassword('StrongPass@2027');
  assert.ok(await verifyPassword('StrongPass@2027', hashed));
  assert.equal(await verifyPassword('WrongPass@2027', hashed), false);

  const token = signAdminJwt(
    {
      id: '11111111-1111-1111-1111-111111111111',
      email: 'admin@test.local',
      username: 'organiser',
      name: 'Super Admin',
      role: ADMIN_ROLES.SUPER_ADMIN,
    },
    config,
  );
  const decoded = verifyAdminJwt(token, config);
  assert.equal(decoded.role, ADMIN_ROLES.SUPER_ADMIN);
  assert.equal(roleHasPermission(ADMIN_ROLES.SUPER_ADMIN, 'manage_admins'), true);
  assert.equal(roleHasPermission(ADMIN_ROLES.PAYMENT_VERIFIER, 'verify_payments'), true);
  assert.equal(roleHasPermission(ADMIN_ROLES.PAYMENT_VERIFIER, 'manage_admins'), false);
  assert.equal(roleHasPermission(ADMIN_ROLES.REGISTRATION_MANAGER, 'verify_payments'), false);

  assert.equal(csvCell('=cmd|"/C calc"!A0'), '"\'=cmd|""/C calc""!A0"');
});

test('Express app exposes /api/health and /api/events with serialized PostgreSQL fields', async () => {
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
  });

  const mockRows = FEST_EVENTS_CATALOG.map((e) => ({
    ...e,
    start_date: null,
    end_date: null,
  }));

  const mockPool = {
    async query(sql, params = []) {
      if (sql.includes('SELECT 1')) return { rows: [{ '?column?': 1 }], rowCount: 1 };
      if (sql.includes('UPPER(event_code) = UPPER($1)')) {
        const match = mockRows.find((r) => r.event_code?.toUpperCase() === String(params[0]).toUpperCase());
        return { rows: match ? [match] : [], rowCount: match ? 1 : 0 };
      }
      if (sql.includes('WHERE id = $1')) {
        const match = mockRows.find((r) => r.id === params[0]);
        return { rows: match ? [match] : [], rowCount: match ? 1 : 0 };
      }
      if (sql.includes('FROM events')) {
        return { rows: mockRows, rowCount: mockRows.length };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  const { server } = await createServer({ config, pool: mockPool, runBootstrap: false });
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.database, 'postgresql');
    assert.equal(healthJson.status, 'healthy');
    assert.equal(healthJson.cache.backend, 'memory-fallback');

    const eventsRes = await fetch(`${baseUrl}/events`);
    assert.equal(eventsRes.status, 200);
    const eventsJson = await eventsRes.json();
    assert.equal(eventsJson.length, 27);

    const futsal = eventsJson.find((e) => e.id === 1);
    assert.equal(futsal.name, 'Futsal');
    assert.equal(futsal.fee, 100);
    assert.equal(futsal.per_member, 1);
    assert.equal(futsal.min_size, 5);
    assert.equal(futsal.max_size, 7);
    assert.equal(futsal.enabled, 1);
    assert.equal(futsal.registration_status, 'OPEN');

    const badEventRes = await fetch(`${baseUrl}/events/bad!id`);
    assert.equal(badEventRes.status, 400);

    const codeEventRes = await fetch(`${baseUrl}/events/TECH-01`);
    assert.equal(codeEventRes.status, 200);
    assert.equal((await codeEventRes.json()).id, 13);

    const missingEventRes = await fetch(`${baseUrl}/events/9999`);
    assert.equal(missingEventRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
