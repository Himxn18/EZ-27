import { Router } from 'express';
import { paymentRepository } from '../repositories/paymentRepository.js';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { serializeRegistrationView } from '../services/registrationService.js';
import { asyncHandler, AppError } from '../utils/errors.js';

export function createAdminPaymentRouter({
  pool,
  verificationService,
  emailService,
  ticketService,
  authMiddleware,
}) {
  const router = Router();

  router.get(
    '/payments',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('view_dashboard'),
    asyncHandler(async (req, res) => {
      const data = await verificationService.listPayments(req.query);
      res.status(200).json(data);
    }),
  );

  router.post(
    '/payments/:id/approve',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('verify_payments'),
    asyncHandler(async (req, res) => {
      const result = await verificationService.approvePayment(req.params.id, req.body, {
        admin: req.admin,
        idempotencyHeader: req.get('Idempotency-Key') || '',
        ipAddress: req.ip,
      });
      res.status(200).json(result);
    }),
  );

  router.post(
    '/payments/:id/reject',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('verify_payments'),
    asyncHandler(async (req, res) => {
      const result = await verificationService.rejectPayment(req.params.id, req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(200).json(result);
    }),
  );

  router.post(
    '/payments/:id/refund',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('verify_payments'),
    asyncHandler(async (req, res) => {
      const result = await verificationService.refundPayment(req.params.id, req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(200).json(result);
    }),
  );

  async function handleResendEmail(identifier, requestedKind, admin) {
    const authRecord = await paymentRepository.findAccessAuthByPaymentOrRegIdentifier(pool, identifier);
    if (!authRecord) throw new AppError(404, 'Registration not found.');

    const detail = await registrationRepository.findRegistrationDetailByUuid(pool, authRecord.id);
    if (!detail) throw new AppError(404, 'Registration not found.');

    const registration = serializeRegistrationView(detail);
    const kind =
      requestedKind && ['welcome', 'utr_submitted', 'hall_ticket', 'payment_rejected'].includes(requestedKind)
        ? requestedKind
        : registration.registration_status === 'CONFIRMED'
          ? 'hall_ticket'
          : registration.raw_payment_status === 'REJECTED'
            ? 'payment_rejected'
            : registration.raw_payment_status === 'SUBMITTED'
              ? 'utr_submitted'
              : 'welcome';

    if (kind === 'hall_ticket' && registration.registration_status !== 'CONFIRMED') {
      throw new AppError(409, 'Hall ticket can only be resent for verified/confirmed registrations.');
    }

    return emailService.sendParticipantEmail({
      kind,
      registration,
      forceResend: true,
      adminId: admin.id,
    });
  }

  router.post(
    '/registrations/:id/resend-ticket',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('resend_tickets'),
    asyncHandler(async (req, res) => {
      const result = await handleResendEmail(req.params.id, req.body?.kind || 'hall_ticket', req.admin);
      res.status(result.ok ? 200 : 502).json(result);
    }),
  );

  router.post(
    '/resend-email',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('resend_tickets'),
    asyncHandler(async (req, res) => {
      const regId = String(req.body?.regId || req.body?.registration_id || '').trim();
      if (!regId) throw new AppError(400, 'regId is required.');
      const result = await handleResendEmail(regId, req.body?.kind || '', req.admin);
      res.status(result.ok ? 200 : 502).json(result);
    }),
  );

  router.get(
    '/registrations/:id/ticket',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('view_dashboard'),
    asyncHandler(async (req, res) => {
      const authRecord = await paymentRepository.findAccessAuthByPaymentOrRegIdentifier(pool, req.params.id);
      if (!authRecord) throw new AppError(404, 'Registration not found.');
      const { buffer, fileName } = await ticketService.ensureHallTicketPdf(authRecord.id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
      res.status(200).send(buffer);
    }),
  );

  router.get(
    '/email-preview/:id',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('view_dashboard'),
    asyncHandler(async (req, res) => {
      const preview = await emailService.readEmailPreview(req.params.id);
      if (!preview) throw new AppError(404, 'No email preview saved yet.');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(preview.html);
    }),
  );

  // Compatibility aliases matching existing Admin.jsx actions
  router.post(
    '/review',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('verify_payments'),
    asyncHandler(async (req, res) => {
      const target = String(req.body?.orderId || req.body?.payment_reference || '').trim();
      if (!target) throw new AppError(400, 'orderId is required.');
      if (req.body?.approve) {
        const result = await verificationService.approvePayment(target, req.body, {
          admin: req.admin,
          idempotencyHeader: req.get('Idempotency-Key') || '',
          ipAddress: req.ip,
        });
        return res.status(200).json(result);
      }
      const result = await verificationService.rejectPayment(target, req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      return res.status(200).json(result);
    }),
  );

  router.post(
    '/refund',
    authMiddleware.requireAdmin,
    authMiddleware.requirePermission('verify_payments'),
    asyncHandler(async (req, res) => {
      const target = String(req.body?.orderId || req.body?.payment_reference || '').trim();
      if (!target) throw new AppError(400, 'orderId is required.');
      const result = await verificationService.refundPayment(target, req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(200).json(result);
    }),
  );

  return router;
}
