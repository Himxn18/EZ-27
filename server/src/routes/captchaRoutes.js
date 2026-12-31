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

  router.post(
    '/verify',
    rateLimiters.generalApiLimiter,
    asyncHandler(async (req, res) => {
      const result = await captchaService.verifyPreview({
        captchaId: req.body?.captcha_id,
        captchaAnswer: req.body?.captcha_answer,
      });
      res.status(200).json(result);
    }),
  );

  return router;
}
