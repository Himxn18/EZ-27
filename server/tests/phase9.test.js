import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from '../index.js';
import { loadConfig } from '../src/config/env.js';
import { FEST_EVENTS_CATALOG } from '../src/config/eventsCatalog.js';
import { ADMIN_ROLES, sanitizeTextInput, signAdminJwt } from '../src/utils/security.js';

const perfMigrationFile = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../migrations/005_performance_indexes.sql',
);

test('005_performance_indexes.sql creates descending and composite indexes for hot queries', async () => {
  const sql = await fs.readFile(perfMigrationFile, 'utf8');
  for (const idx of [
    'ix_registrations_registered_at_desc',
    'ix_registrations_test_reg_at',
    'ix_payments_reg_created_desc',
    'ix_audit_logs_reg_created_desc',
  ]) {
    assert.ok(sql.includes(idx), `Missing index: ${idx}`);
  }
});

test('sanitizeTextInput strips control bytes and compresses whitespace cleanly', () => {
  assert.equal(sanitizeTextInput('  Alice\x00\x07   Bob\n\t '), 'Alice Bob');
});

test('Phase 9 security headers, strict CORS, SQLi resilience, 413 limit, 22P02 error hygiene & 429 rate limiting', async () => {
  const config = loadConfig({
    NODE_ENV: 'test',
    NO_LISTEN: '1',
    SITE_URL: 'https://esplendidez27.vercel.app',
    ALLOWED_ORIGINS: 'https://esplendidez27.vercel.app',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    JWT_SECRET: 'test-jwt-secret-minimum-32-characters-long',
  });

  const adminId = '11111111-1111-1111-1111-111111111111';
  const adminToken = signAdminJwt(
    {
      id: adminId,
      name: 'Super Admin',
      username: 'organiser',
      email: 'admin@test.local',
      role: ADMIN_ROLES.SUPER_ADMIN,
    },
    config,
  );

  const mockPool = {
    async query(sql) {
      const s = sql.replace(/\s+/g, ' ').trim();
      if (s === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };
      if (s.startsWith('SELECT 1 FROM revoked_tokens')) return { rows: [], rowCount: 0 };
      if (s.startsWith('SELECT id, name, username, email, role, is_active')) {
        return {
          rows: [{ id: adminId, name: 'Super Admin', username: 'organiser', email: 'admin@test.local', role: 'SUPER_ADMIN', is_active: true }],
          rowCount: 1,
        };
      }
      if (s.includes('SELECT * FROM admins WHERE id = $1')) {
        return { rows: [], rowCount: 0 };
      }
      if (s.startsWith('SELECT * FROM events ORDER BY id ASC')) {
        return { rows: FEST_EVENTS_CATALOG, rowCount: FEST_EVENTS_CATALOG.length };
      }
      if (s.startsWith('SELECT * FROM events WHERE id = $1')) {
        return { rows: [], rowCount: 0 };
      }
      if (s.startsWith('SELECT COUNT(*)::int AS total FROM registrations')) {
        return { rows: [{ total: 0 }], rowCount: 1 };
      }
      if (s.includes('r.id AS registration_uuid') && s.includes('COALESCE(tm_agg.team_member_count')) {
        return { rows: [], rowCount: 0 };
      }
      if (s.startsWith('INSERT INTO audit_logs')) {
        return { rows: [{ id: 'log-1' }], rowCount: 1 };
      }
      if (s.startsWith('SELECT id, name, username, email, password_hash')) {
        return { rows: [], rowCount: 0 };
      }
      throw Object.assign(new Error('invalid input syntax for type uuid'), { code: '22P02' });
    },
    async connect() {
      return { query: mockPool.query, release() {} };
    },
  };

  const { server } = await createServer({
    config,
    pool: mockPool,
    runBootstrap: false,
    rateLimitOptions: {
      forceEnable: true,
      generalMax: 50,
      loginMax: 2,
      registrationMax: 5,
      paymentMax: 5,
    },
  });
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    // 1. Security headers + allowed CORS origin
    const healthOk = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://esplendidez27.vercel.app' },
    });
    assert.equal(healthOk.status, 200);
    assert.equal(healthOk.headers.get('access-control-allow-origin'), 'https://esplendidez27.vercel.app');
    assert.equal(healthOk.headers.get('cross-origin-resource-policy'), 'cross-origin');
    assert.equal(healthOk.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthOk.headers.get('x-powered-by'), null);
    assert.ok((healthOk.headers.get('content-security-policy') || '').includes("frame-ancestors 'none'"));

    // 2. Untrusted CORS origin rejected cleanly (403)
    const badOrigin = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil-phishing.example' },
    });
    assert.equal(badOrigin.status, 403);

    // 3. SQL injection strings in search / email / event lookup are safely parameterized or rejected 400
    const sqliSearch = await fetch(
      `${baseUrl}/admin/registrations?search=${encodeURIComponent("'; DROP TABLE users; --")}`,
      { headers: { Authorization: `Bearer ${adminToken}` } },
    );
    assert.equal(sqliSearch.status, 200);

    const sqliEvent = await fetch(`${baseUrl}/events/${encodeURIComponent("1' OR '1'='1")}`);
    assert.equal(sqliEvent.status, 400);

    // 4. Oversized payload rejected with 413 Payload Too Large
    const hugeBody = JSON.stringify({ full_name: 'X'.repeat(80000) });
    const tooLargeRes = await fetch(`${baseUrl}/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: hugeBody,
    });
    assert.equal(tooLargeRes.status, 413);

    // 5. Invalid JSON rejected cleanly with 400
    const badJson = await fetch(`${baseUrl}/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(badJson.status, 400);

    // 6. Rate limiter triggers 429 Too Many Requests after threshold (loginMax: 2)
    for (let i = 0; i < 2; i += 1) {
      const r = await fetch(`${baseUrl}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@test.local', password: 'wrong' }),
      });
      assert.equal(r.status, 401);
    }
    const throttled = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.local', password: 'wrong' }),
    });
    assert.equal(throttled.status, 429);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
