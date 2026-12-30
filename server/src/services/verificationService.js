import { withTransaction } from '../db/pool.js';
import { adminRepository } from '../repositories/adminRepository.js';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { parseApprovePaymentInput, parseRejectPaymentInput } from '../schemas/adminAuthSchema.js';
import { serializeRegistrationView } from './registrationService.js';
import { AppError } from '../utils/errors.js';

export function createVerificationService({ pool, emailService = null, cacheService = null }) {
  async function listPayments(filters = {}) {
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 50));
    const offset = Math.max(0, Number(filters.offset) || 0);
    const rows = await adminRepository.listPayments(pool, {
      status: String(filters.status || '').trim(),
      eventId: filters.event_id ? Number(filters.event_id) : null,
      search: String(filters.search || '').trim(),
      limit,
      offset,
    });
    return {
      items: rows.map((r) => ({
        ...r,
        expected_amount: Number(r.expected_amount),
        submitted_amount: r.submitted_amount !== null ? Number(r.submitted_amount) : null,
        is_test: Boolean(r.is_test),
      })),
      limit,
      offset,
    };
  }

  async function approvePayment(identifier, body, { admin, idempotencyHeader = '', ipAddress = null }) {
    const input = parseApprovePaymentInput(body, idempotencyHeader);

    let outcome;
    try {
      outcome = await withTransaction(pool, async (client) => {
        const locked = await adminRepository.lockPaymentAndRegistrationForUpdate(client, identifier);
        if (!locked) {
          throw new AppError(404, 'Payment or registration record not found.');
        }

        const { reg, payment } = locked;

        if (input.idempotency_key) {
          const prior = await adminRepository.findAuditByIdempotencyKey(client, input.idempotency_key);
          if (prior) {
            if (prior.action === 'PAYMENT_APPROVED' && String(prior.entity_id) === String(payment.id)) {
              const detail = await registrationRepository.findRegistrationDetailByUuid(client, reg.id);
              return { detail, idempotentReplay: true };
            }
            throw new AppError(409, 'Idempotency-Key was already used for another operation.');
          }
        }

        if (payment.payment_status === 'VERIFIED' || reg.registration_status === 'CONFIRMED') {
          throw new AppError(409, 'This payment has already been verified and confirmed.');
        }
        if (payment.payment_status === 'REFUNDED' || reg.registration_status === 'CANCELLED') {
          throw new AppError(409, 'Cancelled or refunded registrations cannot be approved.');
        }

        const existingVerified = await adminRepository.findVerifiedPaymentForRegistration(client, reg.id);
        if (existingVerified) {
          throw new AppError(409, 'Another payment for this registration is already verified.');
        }

        const confirmedUtr = input.utr || payment.upi_transaction_id || '';
        if (!/^\d{12}$/.test(confirmedUtr)) {
          throw new AppError(400, 'Enter a valid 12-digit UTR from your bank/UPI statement to approve.');
        }

        if (Number(payment.expected_amount) !== Number(reg.total_amount)) {
          throw new AppError(409, 'Payment obligation does not match registration total fee.');
        }
        if (
          input.amount !== undefined &&
          Number(input.amount.toFixed(2)) !== Number(Number(payment.expected_amount).toFixed(2))
        ) {
          throw new AppError(
            400,
            `Verified amount must equal exact fee ₹${Number(payment.expected_amount)}.`,
          );
        }

        const conflicting = await adminRepository.findConflictingVerifiedOrSubmittedUtr(
          client,
          confirmedUtr,
          reg.id,
        );
        if (conflicting) {
          throw new AppError(
            409,
            'This 12-digit UTR is already linked to another registration.',
          );
        }

        const hallTicketNumber =
          reg.hall_ticket_number || (await registrationRepository.allocateHallTicketNumber(client));

        await client.query(
          `
          UPDATE payments
          SET upi_transaction_id = $2,
              submitted_amount = expected_amount,
              payment_status = 'VERIFIED',
              qr_invalidated_at = COALESCE(qr_invalidated_at, NOW()),
              expires_at = LEAST(COALESCE(expires_at, NOW()), NOW()),
              verified_at = NOW(),
              verified_by = $3,
              rejection_reason = NULL,
              updated_at = NOW()
          WHERE id = $1;
          `,
          [payment.id, confirmedUtr, admin.id],
        );

        await client.query(
          `
          UPDATE registrations
          SET registration_status = 'CONFIRMED',
              payment_status = 'VERIFIED',
              verified_at = NOW(),
              verified_by = $2,
              hall_ticket_number = $3,
              updated_at = NOW()
          WHERE id = $1;
          `,
          [reg.id, admin.id, hallTicketNumber],
        );

        await registrationRepository.insertAuditLog(client, {
          adminId: admin.id,
          registrationId: reg.id,
          action: 'PAYMENT_APPROVED',
          entityType: 'payment',
          entityId: payment.id,
          oldValue: {
            payment_status: payment.payment_status,
            registration_status: reg.registration_status,
            upi_transaction_id: payment.upi_transaction_id,
          },
          newValue: {
            payment_status: 'VERIFIED',
            registration_status: 'CONFIRMED',
            upi_transaction_id: confirmedUtr,
            verified_amount: Number(payment.expected_amount),
            hall_ticket_number: hallTicketNumber,
            notes: input.notes || null,
          },
          ipAddress,
          idempotencyKey: input.idempotency_key || null,
        });

        const detail = await registrationRepository.findRegistrationDetailByUuid(client, reg.id);
        return { detail, idempotentReplay: false };
      });
    } catch (err) {
      if (err?.code === '23505') {
        throw new AppError(409, 'Concurrent approval or duplicate UTR blocked.');
      }
      throw err;
    }

    const serialized = serializeRegistrationView(outcome.detail);
    if (cacheService) {
      await Promise.all([
        cacheService.del(`reg:view:${serialized.registration_uuid}`),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }
    if (emailService && !outcome.idempotentReplay) {
      emailService.queueTask(() =>
        emailService.sendParticipantEmail({
          kind: 'hall_ticket',
          registration: serialized,
          idempotencyKey: `MAIL:hall_ticket:${serialized.registration_uuid}`,
        }),
      );
    }

    return {
      ...serialized,
      idempotent_replay: outcome.idempotentReplay,
    };
  }

  async function rejectPayment(identifier, body, { admin, ipAddress = null }) {
    const { reason } = parseRejectPaymentInput(body);

    const detail = await withTransaction(pool, async (client) => {
      const locked = await adminRepository.lockPaymentAndRegistrationForUpdate(client, identifier);
      if (!locked) {
        throw new AppError(404, 'Payment or registration record not found.');
      }
      const { reg, payment } = locked;

      if (payment.payment_status === 'VERIFIED' || reg.registration_status === 'CONFIRMED') {
        throw new AppError(409, 'Verified payments cannot be rejected.');
      }
      if (payment.payment_status === 'REFUNDED') {
        throw new AppError(409, 'Refunded payments cannot be rejected.');
      }
      if (payment.payment_status === 'REJECTED') {
        throw new AppError(409, 'This payment attempt is already rejected.');
      }

      await client.query(
        `
        UPDATE payments
        SET payment_status = 'REJECTED',
            rejection_reason = $2,
            qr_invalidated_at = COALESCE(qr_invalidated_at, NOW()),
            verified_at = NOW(),
            verified_by = $3,
            updated_at = NOW()
        WHERE id = $1;
        `,
        [payment.id, reason, admin.id],
      );

      // Revert registration_status to PENDING_PAYMENT with payment_status = REJECTED
      // so the participant can regenerate a fresh QR and resubmit without creating duplicate registrations.
      await client.query(
        `
        UPDATE registrations
        SET registration_status = 'PENDING_PAYMENT',
            payment_status = 'REJECTED',
            updated_at = NOW()
        WHERE id = $1;
        `,
        [reg.id],
      );

      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        registrationId: reg.id,
        action: 'PAYMENT_REJECTED',
        entityType: 'payment',
        entityId: payment.id,
        oldValue: {
          payment_status: payment.payment_status,
          registration_status: reg.registration_status,
          upi_transaction_id: payment.upi_transaction_id,
        },
        newValue: {
          payment_status: 'REJECTED',
          registration_status: 'PENDING_PAYMENT',
          rejection_reason: reason,
        },
        ipAddress,
      });

      return registrationRepository.findRegistrationDetailByUuid(client, reg.id);
    });

    const serialized = serializeRegistrationView(detail);
    if (cacheService) {
      await Promise.all([
        cacheService.del(`reg:view:${serialized.registration_uuid}`),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }
    if (emailService && serialized.payment?.id) {
      emailService.queueTask(() =>
        emailService.sendParticipantEmail({
          kind: 'payment_rejected',
          registration: serialized,
          idempotencyKey: `MAIL:payment_rejected:${serialized.payment.id}`,
        }),
      );
    }
    return serialized;
  }

  async function refundPayment(identifier, body, { admin, ipAddress = null }) {
    const { reason } = parseRejectPaymentInput(body);

    const detail = await withTransaction(pool, async (client) => {
      const locked = await adminRepository.lockPaymentAndRegistrationForUpdate(client, identifier);
      if (!locked) {
        throw new AppError(404, 'Payment or registration record not found.');
      }
      const { reg, payment } = locked;

      if (payment.payment_status !== 'VERIFIED') {
        throw new AppError(409, 'Only verified payments can be marked refunded.');
      }

      await client.query(
        `
        UPDATE payments
        SET payment_status = 'REFUNDED',
            rejection_reason = $2,
            qr_invalidated_at = COALESCE(qr_invalidated_at, NOW()),
            updated_at = NOW()
        WHERE id = $1;
        `,
        [payment.id, reason],
      );

      await client.query(
        `
        UPDATE registrations
        SET registration_status = 'CANCELLED',
            payment_status = 'REFUNDED',
            updated_at = NOW()
        WHERE id = $1;
        `,
        [reg.id],
      );

      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        registrationId: reg.id,
        action: 'PAYMENT_REFUNDED',
        entityType: 'payment',
        entityId: payment.id,
        oldValue: {
          payment_status: payment.payment_status,
          registration_status: reg.registration_status,
        },
        newValue: {
          payment_status: 'REFUNDED',
          registration_status: 'CANCELLED',
          reason,
        },
        ipAddress,
      });

      return registrationRepository.findRegistrationDetailByUuid(client, reg.id);
    });

    const serialized = serializeRegistrationView(detail);
    if (cacheService) {
      await Promise.all([
        cacheService.del(`reg:view:${serialized.registration_uuid}`),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }
    return serialized;
  }

  return {
    listPayments,
    approvePayment,
    rejectPayment,
    refundPayment,
  };
}
