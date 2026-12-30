import { Router } from 'express';
import { asyncHandler } from '../utils/errors.js';

export function createCaptchaRouter({ captchaService, rateLimiters }) {
  const router = Router();

  router.get(
    '/challenge',
    rateLimiters.generalApiLimiter,
    asyncHandler(async (_req, res) => {
      const challenge = await captchaService.issueChallenge();
      res.status(200).json(challenge);
    }),
  );

  return router;
}
