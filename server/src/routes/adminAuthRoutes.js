import { Router } from 'express';
import { asyncHandler } from '../utils/errors.js';

export function createAdminAuthRouter({ adminAuthService, authMiddleware, rateLimiters }) {
  const router = Router();

  router.post(
    '/login',
    rateLimiters.adminLoginLimiter,
    asyncHandler(async (req, res) => {
      const result = await adminAuthService.login(req.body, { ipAddress: req.ip });
      res.status(200).json(result);
    }),
  );

  router.post(
    '/logout',
    authMiddleware.requireAdmin,
    asyncHandler(async (req, res) => {
      const result = await adminAuthService.logout({
        admin: req.admin,
        tokenPayload: req.adminJwt,
        ipAddress: req.ip,
      });
      res.status(200).json(result);
    }),
  );

  router.get(
    '/me',
    authMiddleware.requireAdmin,
    asyncHandler(async (req, res) => {
      res.status(200).json(adminAuthService.getMe(req.admin));
    }),
  );

  return router;
}
