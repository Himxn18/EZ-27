import pg from 'pg';

const { Pool } = pg;

/** Ensure PostgreSQL connection pool uses TLS when connecting to Neon/cloud hosts. */
function buildPoolOptions(config) {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required to connect to PostgreSQL.');
  }
  const lowerUrl = config.databaseUrl.toLowerCase();
  const isLocal = lowerUrl.includes('localhost') || lowerUrl.includes('127.0.0.1');
  const requiresSsl = lowerUrl.includes('sslmode=require') || !isLocal;

  return {
    connectionString: config.databaseUrl,
    max: config.isProd ? 20 : 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
    query_timeout: 15000,
    ssl: requiresSsl ? { rejectUnauthorized: config.dbSslRejectUnauthorized } : undefined,
  };
}

export function createPool(config) {
  const pool = new Pool(buildPoolOptions(config));
  pool.on('error', (err) => {
    console.error('[pg] Unexpected pool error:', err.message);
  });
  return pool;
}

export async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('[pg] Rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}
