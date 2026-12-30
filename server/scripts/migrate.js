import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';
import { runMigrations } from '../src/db/migrate.js';

const config = loadConfig();
const pool = createPool(config);
try {
  const applied = await runMigrations(pool);
  console.log(
    applied.length > 0
      ? `[migrate] Applied migrations: ${applied.join(', ')}`
      : '[migrate] Database schema is already up to date.',
  );
} finally {
  await pool.end();
}
