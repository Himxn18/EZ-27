import Redis from 'ioredis';

const DEFAULT_MAX_MEMORY_ITEMS = 2000;

/**
 * Cache-Aside & Atomic Token Store backed by Redis (`REDIS_URL` via ioredis)
 * with graceful, zero-downtime in-memory TTL fallback when Redis is unconfigured or offline.
 */
export function createCacheService({ redisUrl = '', redisClient = null, maxMemoryItems = DEFAULT_MAX_MEMORY_ITEMS } = {}) {
  const memoryStore = new Map();
  let client = redisClient;
  let lastError = null;
  let connected = Boolean(redisClient);

  if (!client && redisUrl) {
    client = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      connectTimeout: 5000,
      retryStrategy(times) {
        if (times > 5) return 5000;
        return Math.min(times * 250, 2000);
      },
    });
  }

  if (client && typeof client.on === 'function') {
    client.on('ready', () => {
      connected = true;
      lastError = null;
    });
    client.on('end', () => {
      connected = false;
    });
    client.on('error', (err) => {
      connected = false;
      lastError = err?.message || 'Redis error';
    });
  }

  function sweepExpiredMemory() {
    const now = Date.now();
    for (const [k, entry] of memoryStore.entries()) {
      if (entry.expiresAt <= now) {
        memoryStore.delete(k);
      }
    }
    while (memoryStore.size > maxMemoryItems) {
      const oldestKey = memoryStore.keys().next().value;
      if (oldestKey === undefined) break;
      memoryStore.delete(oldestKey);
    }
  }

  function isRedisReady() {
    return Boolean(client && (client.status === 'ready' || connected));
  }

  async function getJson(key) {
    if (isRedisReady()) {
      try {
        const raw = await client.get(key);
        if (raw === null || raw === undefined) return { hit: false, value: null };
        return { hit: true, value: JSON.parse(raw) };
      } catch {
        // Fallback smoothly to memory store
      }
    }

    const entry = memoryStore.get(key);
    if (!entry) return { hit: false, value: null };
    if (entry.expiresAt <= Date.now()) {
      memoryStore.delete(key);
      return { hit: false, value: null };
    }
    return { hit: true, value: entry.value };
  }

  async function setJson(key, value, ttlSeconds = 60) {
    const ttl = Math.max(1, Math.floor(Number(ttlSeconds) || 60));
    if (isRedisReady()) {
      try {
        await client.set(key, JSON.stringify(value), 'EX', ttl);
        return true;
      } catch {
        // Fallback cleanly to memory store
      }
    }

    sweepExpiredMemory();
    memoryStore.set(key, {
      value,
      expiresAt: Date.now() + ttl * 1000,
    });
    return true;
  }

  async function del(...keys) {
    const cleanKeys = keys.filter(Boolean);
    if (cleanKeys.length === 0) return 0;

    let deleted = 0;
    for (const k of cleanKeys) {
      if (memoryStore.delete(k)) deleted += 1;
    }
    if (isRedisReady()) {
      try {
        deleted = await client.del(...cleanKeys);
      } catch {
        // Memory store already invalidated
      }
    }
    return deleted;
  }

  async function delPrefix(prefix) {
    const p = String(prefix || '');
    if (!p) return 0;

    let count = 0;
    for (const k of memoryStore.keys()) {
      if (k.startsWith(p)) {
        memoryStore.delete(k);
        count += 1;
      }
    }

    if (isRedisReady() && typeof client.scan === 'function') {
      try {
        let cursor = '0';
        do {
          const [nextCursor, batch] = await client.scan(cursor, 'MATCH', `${p}*`, 'COUNT', 100);
          cursor = nextCursor;
          if (batch.length > 0) {
            await client.del(...batch);
            count += batch.length;
          }
        } while (cursor !== '0');
      } catch {
        // Ignore scan error on fallback
      }
    }
    return count;
  }

  /** Atomically claim a single-use key once within TTL (`true` on first claim, `false` if already claimed). */
  async function claimOnce(key, ttlSeconds = 300) {
    const ttl = Math.max(1, Math.floor(Number(ttlSeconds) || 300));
    if (isRedisReady()) {
      try {
        const res = await client.set(key, '1', 'EX', ttl, 'NX');
        return res === 'OK';
      } catch {
        // Fallback smoothly to memory store
      }
    }

    sweepExpiredMemory();
    const existing = memoryStore.get(key);
    if (existing && existing.expiresAt > Date.now()) {
      return false;
    }
    memoryStore.set(key, {
      value: 1,
      expiresAt: Date.now() + ttl * 1000,
    });
    return true;
  }

  /** Atomically fetch and delete a single-use key (prevents CAPTCHA replay under concurrency). */
  async function consumeOnce(key) {
    if (isRedisReady()) {
      try {
        let raw = null;
        if (typeof client.getdel === 'function') {
          raw = await client.getdel(key);
        } else {
          const txRes = await client.multi().get(key).del(key).exec();
          raw = txRes?.[0]?.[1] ?? null;
        }
        if (raw === null || raw === undefined) return null;
        return JSON.parse(raw);
      } catch {
        // Fallback smoothly to memory store
      }
    }

    const entry = memoryStore.get(key);
    memoryStore.delete(key);
    if (!entry || entry.expiresAt <= Date.now()) return null;
    return entry.value;
  }

  function getStatus() {
    return {
      configured: Boolean(redisUrl || redisClient),
      backend: isRedisReady() ? 'redis' : 'memory-fallback',
      connected: isRedisReady(),
      lastError: isRedisReady() ? null : lastError,
    };
  }

  async function close() {
    memoryStore.clear();
    if (client && typeof client.quit === 'function') {
      try {
        await client.quit();
      } catch {
        if (typeof client.disconnect === 'function') client.disconnect();
      }
    }
  }

  return {
    getJson,
    setJson,
    del,
    delPrefix,
    claimOnce,
    consumeOnce,
    getStatus,
    close,
  };
}
