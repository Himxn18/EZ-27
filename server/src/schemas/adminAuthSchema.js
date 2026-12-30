import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { sanitizeTextInput as clean } from '../utils/security.js';

const adminLoginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required.').max(255),
  password: z.string().min(1, 'Password is required.').max(200),
});

const approvePaymentSchema = z.object({
  utr: z
    .preprocess(
      (v) => (v === undefined || v === null || clean(v) === '' ? undefined : clean(v).replace(/\s+/g, '')),
      z.string().regex(/^\d{12}$/, 'Enter the exact 12-digit UTR from the bank statement.').optional(),
    ),
  amount: z.preprocess(
    (v) => (v === undefined || v === null || clean(v) === '' ? undefined : Number(v)),
    z.number().nonnegative('Verified amount must be zero or positive.').optional(),
  ),
  notes: z.preprocess((v) => clean(v).slice(0, 500), z.string().optional().default('')),
  idempotency_key: z.preprocess((v) => clean(v).slice(0, 128), z.string().optional().default('')),
});

const rejectPaymentSchema = z.object({
  reason: z.preprocess(
    clean,
    z
      .string()
      .min(3, 'Enter a rejection reason (at least 3 characters).')
      .max(500, 'Rejection reason cannot exceed 500 characters.'),
  ),
});

export function parseAdminLoginInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Invalid login payload.');
  }
  const parsed = adminLoginSchema.safeParse({
    identifier: clean(body.email || body.user || body.username || body.identifier),
    password: String(body.password || ''),
  });
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid login credentials.');
  }
  return parsed.data;
}

export function parseApprovePaymentInput(body, idempotencyHeader = '') {
  const payload = body && typeof body === 'object' ? body : {};
  const parsed = approvePaymentSchema.safeParse({
    utr: payload.utr ?? payload.upi_transaction_id,
    amount: payload.amount ?? payload.verified_amount ?? payload.expected_amount,
    notes: payload.notes,
    idempotency_key: idempotencyHeader || payload.idempotency_key,
  });
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid approval payload.');
  }
  return parsed.data;
}

export function parseRejectPaymentInput(body) {
  const payload = body && typeof body === 'object' ? body : {};
  const parsed = rejectPaymentSchema.safeParse({
    reason: payload.reason ?? payload.rejection_reason,
  });
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message || 'Enter a rejection reason.');
  }
  return parsed.data;
}
