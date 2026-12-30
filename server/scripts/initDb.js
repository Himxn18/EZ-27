import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedDatabase } from '../src/db/seed.js';

const config = loadConfig();
const pool = createPool(config);
try {
  const applied = await runMigrations(pool);
  const { eventsCount, adminResult } = await seedDatabase(pool, config);
  console.log(
    JSON.stringify({
      ok: true,
      migrationsApplied: applied,
      eventsCount,
      adminResult,
    }),
  );
} finally {
  await pool.end();
}
