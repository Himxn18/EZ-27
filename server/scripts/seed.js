import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';
import { seedDatabase } from '../src/db/seed.js';

const config = loadConfig();
const pool = createPool(config);
try {
  const { eventsCount, adminResult } = await seedDatabase(pool, config);
  console.log(`[seed] Upserted ${eventsCount} fest events.`);
  console.log('[seed] Admin check:', JSON.stringify(adminResult));
} finally {
  await pool.end();
}
