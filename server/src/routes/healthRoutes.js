import { Router } from 'express';
import { asyncHandler } from '../utils/errors.js';

export function createHealthRouter({ pool, cacheService = null }) {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      await pool.query('SELECT 1');
      res.status(200).json({
        ok: true,
        database: 'postgresql',
        cache: cacheService ? cacheService.getStatus() : { backend: 'disabled' },
        status: 'healthy',
      });
    }),
  );

  return router;
}
