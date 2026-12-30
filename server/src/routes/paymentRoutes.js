import { Router } from 'express';
import { asyncHandler } from '../utils/errors.js';

export function createPaymentRouter({ paymentService, authMiddleware, rateLimiters }) {
  const router = Router();

  router.post(
    '/generate-qr',
    rateLimiters.paymentLimiter,
    authMiddleware.requireParticipantOrAdmin,
    asyncHandler(async (req, res) => {
      const result = await paymentService.generateDynamicQr(
        res.locals.registrationAuth.id,
        req.body,
        { ipAddress: req.ip },
      );
      res.status(200).json(result);
    }),
  );

  router.post(
    '/submit-utr',
    rateLimiters.paymentLimiter,
    authMiddleware.requireParticipantOrAdmin,
    asyncHandler(async (req, res) => {
      const result = await paymentService.submitUtr(
        res.locals.registrationAuth.id,
        req.body,
        res.locals.registrationAuth.registration_number,
        { ipAddress: req.ip },
      );
      res.status(200).json(result);
    }),
  );

  router.get(
    '/:id/status',
    authMiddleware.requireParticipantOrAdmin,
    asyncHandler(async (req, res) => {
      const result = await paymentService.getPaymentStatus(req.params.id);
      res.status(200).json(result);
    }),
  );

  return router;
}
