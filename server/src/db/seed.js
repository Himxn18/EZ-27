import { FEST_EVENTS_CATALOG } from '../config/eventsCatalog.js';
import { ADMIN_ROLES, hashPassword } from '../utils/security.js';
import { withTransaction } from './pool.js';

const RETIRED_EVENT_IDS = [2, 3, 7, 14, 15, 22, 29];

export async function seedEvents(pool) {
  return withTransaction(pool, async (client) => {
    for (const oldId of RETIRED_EVENT_IDS) {
      const refRes = await client.query(
        'SELECT 1 FROM registrations WHERE event_id = $1 LIMIT 1',
        [oldId],
      );
      if (refRes.rowCount > 0) {
        await client.query(
          "UPDATE events SET registration_status = 'CLOSED', event_code = NULL, updated_at = NOW() WHERE id = $1",
          [oldId],
        );
      } else {
        await client.query('DELETE FROM events WHERE id = $1', [oldId]);
      }
    }

    for (const ev of FEST_EVENTS_CATALOG) {
      await client.query(
        `
        INSERT INTO events (
          id, event_code, event_name, event_description, event_category,
          registration_fee, group_fee, per_member, registration_type,
          min_team_size, maximum_team_size, registration_status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (id) DO UPDATE SET
          event_code = EXCLUDED.event_code,
          event_name = EXCLUDED.event_name,
          event_description = EXCLUDED.event_description,
          event_category = EXCLUDED.event_category,
          registration_fee = EXCLUDED.registration_fee,
          group_fee = EXCLUDED.group_fee,
          per_member = EXCLUDED.per_member,
          registration_type = EXCLUDED.registration_type,
          min_team_size = EXCLUDED.min_team_size,
          maximum_team_size = EXCLUDED.maximum_team_size,
          registration_status = EXCLUDED.registration_status,
          updated_at = NOW();
        `,
        [
          ev.id,
          ev.event_code,
          ev.event_name,
          ev.event_description,
          ev.event_category,
          ev.registration_fee,
          ev.group_fee,
          ev.per_member,
          ev.registration_type,
          ev.min_team_size,
          ev.maximum_team_size,
          ev.registration_status,
        ],
      );
    }

    return FEST_EVENTS_CATALOG.length;
  });
}

export async function seedSuperAdmin(pool, seedAdmin) {
  const email = String(seedAdmin?.email || '').trim().toLowerCase();
  const username = String(seedAdmin?.username || '').trim();
  const name = String(seedAdmin?.name || 'Super Admin').trim();
  const password = String(seedAdmin?.password || '').trim();

  if (!email || !password) {
    return { seeded: false, reason: 'missing_credentials' };
  }
  if (password.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD / ADMIN_PASSWORD must be at least 12 characters.');
  }

  const existing = await pool.query(
    'SELECT id, email, role FROM admins WHERE LOWER(email) = $1 OR username = $2 LIMIT 1',
    [email, username || null],
  );
  if (existing.rowCount > 0) {
    return { seeded: false, reason: 'already_exists', adminId: existing.rows[0].id };
  }

  const passwordHash = await hashPassword(password);
  const inserted = await pool.query(
    `
    INSERT INTO admins (name, username, email, password_hash, role, is_active)
    VALUES ($1, $2, $3, $4, $5, TRUE)
    RETURNING id, email, username, role;
    `,
    [name, username || null, email, passwordHash, ADMIN_ROLES.SUPER_ADMIN],
  );

  return { seeded: true, admin: inserted.rows[0] };
}

export async function seedDatabase(pool, config) {
  const eventsCount = await seedEvents(pool);
  const adminResult = await seedSuperAdmin(pool, config.seedAdmin);
  return { eventsCount, adminResult };
}
