import { Router } from 'express';
import { AppError, asyncHandler } from '../utils/errors.js';

export function serializeEvent(row) {
  const fee = Number(row.registration_fee);
  const groupFee = Number(row.group_fee || 0);
  const perMember = row.per_member ? 1 : 0;
  const minSize = Number(row.min_team_size);
  const maxSize = Number(row.maximum_team_size);
  const enabled = row.registration_status === 'OPEN' ? 1 : 0;

  return {
    // Primary React frontend fields preserved
    id: Number(row.id),
    event_code: row.event_code || null,
    name: row.event_name,
    fee,
    group_fee: groupFee,
    per_member: perMember,
    min_size: minSize,
    max_size: maxSize,
    enabled,
    // Structured PostgreSQL fields
    event_name: row.event_name,
    event_description: row.event_description,
    event_category: row.event_category,
    registration_fee: fee,
    registration_type: row.registration_type,
    min_team_size: minSize,
    maximum_team_size: maxSize,
    registration_status: row.registration_status,
    start_date: row.start_date,
    end_date: row.end_date,
  };
}

export function createEventRouter({ pool, cacheService = null }) {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      if (cacheService) {
        const cached = await cacheService.getJson('events:all');
        if (cached.hit && Array.isArray(cached.value)) {
          res.setHeader('X-Cache', 'HIT');
          return res.status(200).json(cached.value);
        }
      }

      const result = await pool.query('SELECT * FROM events ORDER BY id ASC');
      const items = result.rows.map(serializeEvent);
      if (cacheService) {
        await cacheService.setJson('events:all', items, 300);
        res.setHeader('X-Cache', 'MISS');
      }
      res.status(200).json(items);
    }),
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const rawParam = String(req.params.id || '').trim();
      const cacheKey = `events:id:${rawParam.toLowerCase()}`;

      if (cacheService && (/^\d+$/.test(rawParam) || /^[a-zA-Z0-9_-]{2,24}$/.test(rawParam))) {
        const cached = await cacheService.getJson(cacheKey);
        if (cached.hit && cached.value) {
          res.setHeader('X-Cache', 'HIT');
          return res.status(200).json(cached.value);
        }
      }

      const numericId = /^\d+$/.test(rawParam) ? Number(rawParam) : null;

      let result;
      if (numericId !== null) {
        if (!Number.isInteger(numericId) || numericId < 1) {
          throw new AppError(400, 'Invalid event ID.');
        }
        result = await pool.query('SELECT * FROM events WHERE id = $1 LIMIT 1', [numericId]);
      } else if (/^[a-zA-Z0-9_-]{2,24}$/.test(rawParam)) {
        result = await pool.query(
          'SELECT * FROM events WHERE UPPER(event_code) = UPPER($1) LIMIT 1',
          [rawParam],
        );
      } else {
        throw new AppError(400, 'Invalid event ID.');
      }

      if (result.rowCount === 0) {
        throw new AppError(404, 'Event not found.');
      }
      const serialized = serializeEvent(result.rows[0]);
      if (cacheService) {
        await cacheService.setJson(cacheKey, serialized, 300);
        res.setHeader('X-Cache', 'MISS');
      }
      res.status(200).json(serialized);
    }),
  );

  return router;
}
