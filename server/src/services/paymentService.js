import QRCode from 'qrcode';
import { withTransaction } from '../db/pool.js';
import { paymentRepository } from '../repositories/paymentRepository.js';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { parseGenerateQrInput, parseSubmitUtrInput } from '../schemas/paymentSchema.js';
import { serializeRegistrationView } from './registrationService.js';
import { AppError } from '../utils/errors.js';

const DEFAULT_QR_TTL_MS = 5 * 60 * 1000;

function sanitizeUpiNote(text) {
  return String(text || '')
    .replace(/[^a-zA-Z0-9\s.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);
}

/** Build an NPCI-compliant `upi://pay` URI using server-controlled payee & PostgreSQL amount. */
export function buildUpiUri({ payeeUpiId, payeeName, amount, paymentReference, transactionNote }) {
  const params = new URLSearchParams({
    pa: payeeUpiId,
    pn: payeeName,
    tr: paymentReference,
    tn: sanitizeUpiNote(transactionNote),
    am: Number(amount).toFixed(2),
    cu: 'INR',
  });
  return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}

async function renderQrDataUrl(upiUri) {
  return QRCode.toDataURL(upiUri, {
    width: 300,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#111827', light: '#ffffff' },
  });
}

function serializePaymentStatus(row) {
  const nowMs = Date.now();
  const expiresMs = row.expires_at ? new Date(row.expires_at).getTime() : 0;
  const ttlSeconds =
    row.payment_status === 'PENDING' && !row.qr_invalidated_at && expiresMs > nowMs
      ? Math.ceil((expiresMs - nowMs) / 1000)
      : 0;
  const qrValid = Boolean(
    row.payment_status === 'PENDING' &&
      row.upi_uri &&
      !row.qr_invalidated_at &&
      ttlSeconds > 0,
  );
  const checkoutCompleted = Boolean(
    row.registration_status === 'CONFIRMED' ||
      row.payment_status === 'SUBMITTED' ||
      row.payment_status === 'VERIFIED',
  );

  return {
    payment_id: row.id,
    payment_reference: row.payment_reference,
    registration_number: row.registration_number,
    registration_status: row.registration_status,
    payment_status: row.payment_status,
    expected_amount: Number(row.expected_amount),
    submitted_amount: row.submitted_amount !== null ? Number(row.submitted_amount) : null,
    currency: 'INR',
    payment_method: row.payment_method,
    payment_app: row.payment_app || null,
    upi_transaction_id: row.upi_transaction_id || null,
    upi_uri: qrValid ? row.upi_uri || null : null,
    transaction_date: row.transaction_date || null,
    qr_generated_at: row.qr_generated_at || null,
    qr_invalidated_at: row.qr_invalidated_at || null,
    expires_at: row.expires_at || null,
    ttl_seconds: ttlSeconds,
    qr_valid: qrValid,
    checkout_completed: checkoutCompleted,
    is_expired: Boolean(
      row.payment_status === 'PENDING' && (row.qr_invalidated_at || (row.expires_at && ttlSeconds === 0)),
    ),
    submitted_at: row.submitted_at || null,
    verified_at: row.verified_at || null,
    rejection_reason: row.rejection_reason || null,
  };
}

export function createPaymentService({
  pool,
  config,
  qrTtlMs = DEFAULT_QR_TTL_MS,
  minUtrSubmitDelayMs = config?.minUtrSubmitDelayMs ?? 0,
  emailService = null,
  cacheService = null,
  captchaService = null,
}) {
  async function generateDynamicQr(registrationUuid, body, { ipAddress = null } = {}) {
    if (!registrationUuid && body) {
      parseGenerateQrInput(body);
    }

    const session = await withTransaction(pool, async (client) => {
      const reg = await paymentRepository.findRegistrationForUpdate(client, registrationUuid);
      if (!reg) {
        throw new AppError(404, 'Registration not found.');
      }
      if (reg.registration_status === 'CONFIRMED') {
        throw new AppError(
          409,
          'Checkout already completed — this registration is confirmed and its payment QR is permanently invalidated.',
        );
      }
      if (reg.registration_status === 'CANCELLED') {
        throw new AppError(409, 'Cancelled registrations cannot generate payment QRs.');
      }
      if (reg.registration_status === 'PENDING_VERIFICATION' || reg.payment_status === 'SUBMITTED') {
        throw new AppError(
          409,
          'Checkout is locked — UTR already submitted and QR invalidated while awaiting verification.',
        );
      }
      if (Number(reg.total_amount) <= 0) {
        throw new AppError(409, 'No payment is required for a free event.');
      }

      let payment = await paymentRepository.findLatestPaymentForUpdate(client, reg.id);
      const now = new Date();
      const nowMs = now.getTime();
      const existingExpiresMs = payment?.expires_at ? new Date(payment.expires_at).getTime() : 0;

      // Return active unexpired session idempotently so live payments keep their payment reference.
      if (
        payment &&
        payment.payment_status === 'PENDING' &&
        !payment.qr_invalidated_at &&
        payment.upi_uri &&
        existingExpiresMs > nowMs
      ) {
        return {
          reg,
          payment,
          reused: true,
        };
      }

      const expiresAt = new Date(nowMs + qrTtlMs);

      if (payment && payment.payment_status === 'PENDING' && !payment.upi_uri && !payment.qr_invalidated_at) {
        const upiUri = buildUpiUri({
          payeeUpiId: config.payeeUpiId,
          payeeName: config.payeeName,
          amount: reg.total_amount,
          paymentReference: payment.payment_reference,
          transactionNote: `${config.festName} ${reg.registration_number} ${reg.event_name}`,
        });
        payment = await paymentRepository.activatePaymentQr(client, {
          paymentId: payment.id,
          upiUri,
          qrGeneratedAt: now.toISOString(),
          expiresAt: expiresAt.toISOString(),
        });
      } else {
        if (payment && payment.payment_status === 'PENDING') {
          await paymentRepository.expirePendingPayment(client, payment.id);
        }
        const totalAttempts = await paymentRepository.countPaymentsForRegistration(client, reg.id);
        const paymentReference = `${reg.registration_number}-${totalAttempts + 1}`;
        const upiUri = buildUpiUri({
          payeeUpiId: config.payeeUpiId,
          payeeName: config.payeeName,
          amount: reg.total_amount,
          paymentReference,
          transactionNote: `${config.festName} ${reg.registration_number} ${reg.event_name}`,
        });

        payment = await paymentRepository.createFreshPaymentAttempt(client, {
          registrationId: reg.id,
          paymentReference,
          expectedAmount: reg.total_amount,
          upiUri,
          qrGeneratedAt: now.toISOString(),
          expiresAt: expiresAt.toISOString(),
        });

        if (reg.registration_status === 'REJECTED' || reg.payment_status === 'REJECTED') {
          await client.query(
            `
            UPDATE registrations
            SET registration_status = 'PENDING_PAYMENT',
                payment_status = 'PENDING',
                updated_at = NOW()
            WHERE id = $1;
            `,
            [reg.id],
          );
        }
      }

      await registrationRepository.insertAuditLog(client, {
        registrationId: reg.id,
        action: 'PAYMENT_QR_GENERATED',
        entityType: 'payment',
        entityId: payment.id,
        newValue: {
          payment_reference: payment.payment_reference,
          expected_amount: Number(payment.expected_amount),
          expires_at: payment.expires_at,
        },
        ipAddress,
      });

      return { reg, payment, reused: false };
    });

    if (cacheService) {
      await cacheService.del(`reg:view:${session.reg.id}`);
    }

    const qrDataUrl = await renderQrDataUrl(session.payment.upi_uri);
    const summary = serializePaymentStatus({
      ...session.payment,
      registration_number: session.reg.registration_number,
      registration_status: session.reg.registration_status,
    });

    return {
      ...summary,
      payee_upi_id: config.payeeUpiId,
      payee_name: config.payeeName,
      qr_data_url: qrDataUrl,
      reused: session.reused,
    };
  }

  async function recordFraudAuditSafe(data) {
    try {
      await registrationRepository.insertAuditLog(pool, data);
    } catch {
      // Ignore audit failures inside mock pools lacking fraud audit stubs
    }
  }

  async function submitUtr(registrationUuid, body, paramId = '', { ipAddress = null } = {}) {
    if (captchaService?.isRequired()) {
      await captchaService.verifyAndConsume({
        captchaId: body?.captcha_id,
        captchaAnswer: body?.captcha_answer,
      });
    }

    const input = parseSubmitUtrInput(body, paramId);

    let result;
    let duplicateBlockAudit = null;
    try {
      result = await withTransaction(pool, async (client) => {
        const reg = await paymentRepository.findRegistrationForUpdate(client, registrationUuid);
        if (!reg) {
          throw new AppError(404, 'Registration not found.');
        }
        if (reg.registration_status === 'CONFIRMED') {
          throw new AppError(
            409,
            'Payment for this registration is already verified and checkout is completed.',
          );
        }
        if (reg.registration_status === 'CANCELLED') {
          throw new AppError(409, 'Cancelled registrations cannot accept payment submissions.');
        }
        if (reg.registration_status === 'PENDING_VERIFICATION' || reg.payment_status === 'SUBMITTED') {
          throw new AppError(
            409,
            'Your UTR has already been submitted, this QR has been invalidated, and your payment is awaiting verification.',
          );
        }
        if (Number(reg.total_amount) <= 0) {
          throw new AppError(409, 'No payment is required for a free event.');
        }

        const payment = await paymentRepository.findLatestPaymentForUpdate(client, reg.id);
        if (!payment || payment.payment_status !== 'PENDING' || payment.qr_invalidated_at) {
          throw new AppError(409, 'Generate a fresh Dynamic UPI QR code before submitting a UTR.');
        }
        if (!payment.qr_generated_at || !payment.upi_uri) {
          throw new AppError(400, 'Please generate your Dynamic UPI QR code first before entering a UTR.');
        }

        if (minUtrSubmitDelayMs > 0) {
          const qrAgeMs = Date.now() - new Date(payment.qr_generated_at).getTime();
          if (qrAgeMs >= 0 && qrAgeMs < minUtrSubmitDelayMs) {
            const waitSecs = Math.max(1, Math.ceil((minUtrSubmitDelayMs - qrAgeMs) / 1000));
            throw new AppError(
              400,
              `Please complete scanning & UPI payment before entering your UTR (wait ${waitSecs}s after QR appears).`,
            );
          }
        }

        if (input.payment_reference && input.payment_reference !== payment.payment_reference) {
          throw new AppError(400, 'Payment reference does not match the active registration QR session.');
        }
        if (
          input.submitted_amount !== undefined &&
          Number(input.submitted_amount.toFixed(2)) !== Number(Number(payment.expected_amount).toFixed(2))
        ) {
          throw new AppError(
            400,
            `Submitted amount must match the exact event fee (₹${Number(payment.expected_amount)}).`,
          );
        }

        // Serialize concurrent attempts claiming the exact same 12-digit UTR across all events.
        await registrationRepository.acquireAdvisoryLock(client, `utr:${input.upi_transaction_id}`);

        const conflictingUtr = await paymentRepository.findDuplicateActiveUtr(
          client,
          input.upi_transaction_id,
          payment.id,
        );
        if (conflictingUtr) {
          duplicateBlockAudit = {
            registrationId: reg.id,
            action: 'DUPLICATE_UTR_BLOCKED',
            entityType: 'payment',
            entityId: payment.id,
            newValue: {
              attempted_utr: input.upi_transaction_id,
              payment_reference: payment.payment_reference,
              conflicting_payment_reference: conflictingUtr.payment_reference,
            },
            ipAddress,
          };
          throw new AppError(
            409,
            `This 12-digit UTR is already linked to another registration (${conflictingUtr.payment_reference}). Each event registration requires its own separate payment and unique UTR.`,
          );
        }

        const updatedPayment = await paymentRepository.markPaymentSubmitted(client, {
          paymentId: payment.id,
          registrationId: reg.id,
          utr: input.upi_transaction_id,
          submittedAmount: Number(payment.expected_amount),
          transactionDate: input.transaction_date,
          paymentApp: input.payment_app,
        });
        if (!updatedPayment) {
          throw new AppError(409, 'Could not submit UTR for this payment state.');
        }

        await registrationRepository.insertAuditLog(client, {
          registrationId: reg.id,
          action: 'UTR_SUBMITTED',
          entityType: 'payment',
          entityId: payment.id,
          oldValue: { payment_status: payment.payment_status, registration_status: reg.registration_status },
          newValue: {
            payment_reference: payment.payment_reference,
            upi_transaction_id: input.upi_transaction_id,
            transaction_date: input.transaction_date,
            payment_app: input.payment_app || null,
            submitted_amount: Number(payment.expected_amount),
            qr_invalidated: true,
            payment_status: 'SUBMITTED',
          },
          ipAddress,
        });

        const detail = await registrationRepository.findRegistrationDetailByUuid(client, reg.id);
        return { detail, updatedPayment };
      });
    } catch (err) {
      if (duplicateBlockAudit) {
        await recordFraudAuditSafe(duplicateBlockAudit);
      }
      if (err?.code === '23505') {
        throw new AppError(
          409,
          'This 12-digit UTR has already been used for another registration. Duplicate UTR submissions are blocked.',
        );
      }
      throw err;
    }

    if (cacheService) {
      await Promise.all([
        cacheService.del(`reg:view:${result.detail.row.registration_uuid}`),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }

    const serialized = serializeRegistrationView(result.detail);
    if (emailService) {
      const payId = result.updatedPayment.id;
      emailService.queueTask(() =>
        Promise.allSettled([
          emailService.sendParticipantEmail({
            kind: 'utr_submitted',
            registration: serialized,
            idempotencyKey: `MAIL:utr_submitted:${payId}`,
          }),
          emailService.sendOrganiserAlert({
            kind: 'payment_review',
            registration: serialized,
            idempotencyKey: `MAIL:alert_review:${payId}`,
          }),
        ]),
      );
    }

    return {
      ...serialized,
      payment_summary: serializePaymentStatus({
        ...result.updatedPayment,
        registration_number: result.detail.row.registration_number,
        registration_status: result.detail.row.registration_status,
      }),
    };
  }

  async function getPaymentStatus(identifier) {
    const row = await paymentRepository.findPaymentStatusSummary(pool, identifier);
    if (!row) {
      throw new AppError(404, 'Payment record not found.');
    }
    const base = serializePaymentStatus(row);
    let qrDataUrl = null;
    if (base.qr_valid && row.upi_uri) {
      qrDataUrl = await renderQrDataUrl(row.upi_uri);
    }
    return {
      ...base,
      payee_upi_id: config.payeeUpiId,
      payee_name: config.payeeName,
      qr_data_url: qrDataUrl,
    };
  }

  return {
    generateDynamicQr,
    submitUtr,
    getPaymentStatus,
  };
}
