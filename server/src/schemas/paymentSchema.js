import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { sanitizeTextInput as cleanText } from '../utils/security.js';

const generateQrSchema = z.object({
  registration_identifier: z.string().min(1, 'Registration ID is required.').max(64),
});

function todayIsoIst() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

const DUMMY_UTRS = new Set([
  '123456789012',
  '012345678901',
  '987654321098',
  '123456123456',
]);

function isPlausibleUtr(utr) {
  if (!/^\d{12}$/.test(utr)) return false;
  if (/^(\d)\1{11}$/.test(utr)) return false;
  if (DUMMY_UTRS.has(utr)) return false;
  return true;
}

const submitUtrSchema = z.object({
  registration_identifier: z.string().min(1, 'Registration ID is required.').max(64),
  payment_reference: z.string().max(64).optional().default(''),
  upi_transaction_id: z.preprocess(
    (v) => cleanText(v).replace(/\s+/g, ''),
    z
      .string()
      .regex(/^\d{12}$/, 'Enter the exact 12-digit UPI UTR / Reference number.')
      .refine(isPlausibleUtr, 'Please enter your genuine 12-digit UPI UTR number (dummy or repeating patterns are blocked).'),
  ),
  transaction_date: z.preprocess(
    (v) => cleanText(v) || todayIsoIst(),
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Transaction date must be in YYYY-MM-DD format.')
      .refine((val) => {
        const parsed = new Date(`${val}T00:00:00Z`);
        if (Number.isNaN(parsed.getTime())) return false;
        return val <= todayIsoIst();
      }, 'Transaction date cannot be in the future.'),
  ),
  submitted_amount: z.preprocess(
    (v) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
    z.number().nonnegative('Submitted amount cannot be negative.').optional(),
  ),
  payment_app: z.preprocess(
    (v) => cleanText(v).slice(0, 40),
    z.string().max(40).optional().default(''),
  ),
  confirmed_payment: z
    .boolean()
    .optional()
    .refine((v) => v !== false, 'Confirm that you completed the UPI transfer before submitting your UTR.'),
});

export function parseGenerateQrInput(body, paramId = '') {
  const payload = body && typeof body === 'object' ? body : {};
  const registrationIdentifier = cleanText(
    paramId || payload.registration_id || payload.registration_number || payload.regId || payload.id,
  );
  const res = generateQrSchema.safeParse({ registration_identifier: registrationIdentifier });
  if (!res.success) {
    throw new AppError(400, res.error.issues[0]?.message || 'Registration ID is required.');
  }
  return res.data;
}

export function parseSubmitUtrInput(body, paramId = '') {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Invalid payment submission payload.');
  }
  const normalized = {
    registration_identifier: cleanText(
      paramId || body.registration_id || body.registration_number || body.regId || body.id,
    ),
    payment_reference: cleanText(body.payment_reference || body.order_id || body.orderId),
    upi_transaction_id: body.upi_transaction_id ?? body.utr ?? body.transaction_id,
    transaction_date: body.transaction_date ?? body.transactionDate,
    submitted_amount: body.submitted_amount ?? body.submittedAmount ?? body.amount,
    payment_app: body.payment_app ?? body.paymentApp ?? '',
    confirmed_payment: body.confirmed_payment ?? body.confirmedPayment,
  };

  const res = submitUtrSchema.safeParse(normalized);
  if (!res.success) {
    const first = res.error.issues[0];
    throw new AppError(400, first?.message || 'Check your UTR payment details.', {
      fields: res.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  return res.data;
}
