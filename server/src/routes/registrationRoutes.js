import { Router } from 'express';
import { asyncHandler } from '../utils/errors.js';

export function createRegistrationRouter({
  registrationService,
  paymentService,
  ticketService,
  authMiddleware,
  rateLimiters,
}) {
  const router = Router();

  router.post(
    '/',
    rateLimiters.registrationLimiter,
    asyncHandler(async (req, res) => {
      const result = await registrationService.registerParticipant(req.body, {
        ipAddress: req.ip,
      });
      res.status(201).json(result);
    }),
  );

  router.get(
    '/:id',
    authMiddleware.requireParticipantOrAdmin,
    asyncHandler(async (_req, res) => {
      const cacheMeta = { hit: false };
      const detail = await registrationService.getRegistrationByIdentifier(
        res.locals.registrationAuth.registration_number,
        { cacheMeta },
      );
      res.setHeader('X-Cache', cacheMeta.hit ? 'HIT' : 'MISS');
      res.status(200).json(detail);
    }),
  );

  router.post(
    '/:id/generate-qr',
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
    '/:id/submit-payment',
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

  const serveTicketPdf = asyncHandler(async (_req, res) => {
    const { buffer, fileName } = await ticketService.ensureHallTicketPdf(
      res.locals.registrationAuth.id,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.status(200).send(buffer);
  });

  router.get('/:id/ticket', authMiddleware.requireParticipantOrAdmin, serveTicketPdf);
  router.get('/:id/receipt', authMiddleware.requireParticipantOrAdmin, serveTicketPdf);

  router.get(
    '/:id/qr',
    authMiddleware.requireParticipantOrAdmin,
    asyncHandler(async (_req, res) => {
      const qrInfo = await ticketService.getHallTicketQr(res.locals.registrationAuth.id);
      res.status(200).json(qrInfo);
    }),
  );

  return router;
}
