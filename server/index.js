import http from 'node:http';
import { loadConfig } from './src/config/env.js';
import { createPool } from './src/db/pool.js';
import { runMigrations } from './src/db/migrate.js';
import { seedDatabase } from './src/db/seed.js';
import { createApp } from './src/app.js';

export async function createServer({
  config = loadConfig(),
  pool = null,
  runBootstrap = true,
  qrTtlMs,
  minUtrSubmitDelayMs,
  emailOptions,
  rateLimitOptions,
  cacheService = null,
  captchaOptions,
} = {}) {
  const activePool = pool || createPool(config);
  if (runBootstrap) {
    await runMigrations(activePool);
    await seedDatabase(activePool, config);
  }
  const app = createApp({
    pool: activePool,
    config,
    qrTtlMs,
    minUtrSubmitDelayMs,
    emailOptions,
    rateLimitOptions,
    cacheService,
    captchaOptions,
  });
  if (runBootstrap && app.locals.cacheService) {
    await app.locals.cacheService.delPrefix('events:');
  }
  const server = http.createServer(app);
  return {
    app,
    server,
    pool: activePool,
    config,
    emailService: app.locals.emailService,
    ticketService: app.locals.ticketService,
    cacheService: app.locals.cacheService,
    captchaService: app.locals.captchaService,
  };
}

const isMainModule =
  process.argv[1] &&
  new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href === import.meta.url;

if (isMainModule && process.env.NO_LISTEN !== '1') {
  const config = loadConfig();
  const { server, pool, emailService, cacheService } = await createServer({ config });

  const shutdown = async (signal) => {
    console.log(`[ez-server] Received ${signal}, draining connections...`);
    await Promise.race([
      emailService.flushPending(),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    server.close(async () => {
      try {
        await cacheService?.close();
      } catch {}
      try {
        await pool.end();
      } catch {}
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 6000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  server.listen(config.port, () => {
    const cacheInfo = cacheService?.getStatus();
    console.log(
      `[ez-server] PostgreSQL Node API listening on port ${config.port} (cache=${cacheInfo?.backend || 'memory'})`,
    );
  });
}
