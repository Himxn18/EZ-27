import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { ADMIN_ROLES, sanitizeTextInput as clean } from '../utils/security.js';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export function parseRegistrationListQuery(query = {}) {
  const page = Math.max(1, Number.parseInt(String(query.page || '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(query.limit || '25'), 10) || 25));
  const scopeRaw = clean(query.scope || 'all').toLowerCase();
  const scope = ['all', 'live', 'test'].includes(scopeRaw) ? scopeRaw : 'all';

  const dateFrom = clean(query.date_from);
  const dateTo = clean(query.date_to);
  if (dateFrom && !dateRegex.test(dateFrom)) {
    throw new AppError(400, 'date_from must be YYYY-MM-DD.');
  }
  if (dateTo && !dateRegex.test(dateTo)) {
    throw new AppError(400, 'date_to must be YYYY-MM-DD.');
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit,
    search: clean(query.search || query.q).slice(0, 120),
    eventId: query.event_id ? Number(query.event_id) || null : null,
    eventCode: clean(query.event_code).slice(0, 24),
    paymentStatus: clean(query.payment_status).toUpperCase(),
    registrationStatus: clean(query.registration_status).toUpperCase(),
    scope,
    dateFrom,
    dateTo,
  };
}

const eventCreateSchema = z
  .object({
    event_code: z.preprocess((v) => clean(v).toUpperCase(), z.string().regex(/^[A-Z0-9_-]{2,24}$/).optional().or(z.literal(''))),
    event_name: z.preprocess(clean, z.string().min(2, 'Event name is required.').max(140)),
    event_category: z.preprocess(clean, z.string().min(2).max(60).default('General')),
    event_description: z.preprocess(clean, z.string().max(1000).optional().default('')),
    registration_fee: z.coerce.number().nonnegative('Fee cannot be negative.'),
    group_fee: z.coerce.number().nonnegative('Group fee cannot be negative.').optional().default(0),
    per_member: z.boolean().optional().default(false),
    min_team_size: z.coerce.number().int().min(1).max(30).optional().default(1),
    maximum_team_size: z.coerce.number().int().min(1).max(30).optional().default(1),
    registration_status: z.enum(['OPEN', 'CLOSED']).optional().default('OPEN'),
  })
  .refine((d) => d.maximum_team_size >= d.min_team_size, {
    message: 'maximum_team_size must be greater than or equal to min_team_size.',
  });

export function parseCreateEventInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Invalid event payload.');
  }
  const normalized = {
    event_code: body.event_code ?? '',
    event_name: body.event_name ?? body.name,
    event_category: body.event_category ?? body.category ?? 'General',
    event_description: body.event_description ?? body.description ?? '',
    registration_fee: body.registration_fee ?? body.fee ?? 0,
    group_fee: body.group_fee ?? 0,
    per_member: Boolean(Number(body.per_member) || body.per_member === true),
    min_team_size: body.min_team_size ?? body.min_size ?? 1,
    maximum_team_size: body.maximum_team_size ?? body.max_size ?? 1,
    registration_status:
      body.registration_status || (body.enabled !== undefined ? (Number(body.enabled) ? 'OPEN' : 'CLOSED') : 'OPEN'),
  };

  const res = eventCreateSchema.safeParse(normalized);
  if (!res.success) {
    throw new AppError(400, res.error.issues[0]?.message || 'Check event settings.');
  }
  const data = res.data;
  return {
    ...data,
    registration_type: data.maximum_team_size > 1 ? 'team' : 'individual',
  };
}

export function parseUpdateEventInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Invalid event update payload.');
  }
  const fee = Number(body.registration_fee ?? body.fee);
  const groupFee = Number(body.group_fee ?? 0);
  const minSize = Number(body.min_team_size ?? body.min_size);
  const maxSize = Number(body.maximum_team_size ?? body.max_size);
  const perMember = Boolean(Number(body.per_member) || body.per_member === true);
  const status = body.registration_status
    ? String(body.registration_status).toUpperCase()
    : Number(body.enabled)
      ? 'OPEN'
      : 'CLOSED';

  if (
    !Number.isFinite(fee) ||
    fee < 0 ||
    !Number.isFinite(groupFee) ||
    groupFee < 0 ||
    !Number.isInteger(minSize) ||
    minSize < 1 ||
    !Number.isInteger(maxSize) ||
    maxSize < minSize ||
    maxSize > 30 ||
    !['OPEN', 'CLOSED'].includes(status)
  ) {
    throw new AppError(400, 'Check fee and team size values.');
  }

  return {
    registration_fee: fee,
    group_fee: groupFee,
    per_member: perMember,
    min_team_size: minSize,
    maximum_team_size: maxSize,
    registration_type: maxSize > 1 ? 'team' : 'individual',
    registration_status: status,
    ...(body.event_description !== undefined ? { event_description: clean(body.event_description) } : {}),
  };
}

const createAdminSchema = z.object({
  name: z.preprocess(clean, z.string().min(2, 'Admin name is required.').max(120)),
  username: z.preprocess(
    clean,
    z.string().min(3, 'Username must be at least 3 characters.').max(80).regex(/^[a-zA-Z0-9._-]+$/, 'Invalid username characters.').optional().or(z.literal('')),
  ),
  email: z.preprocess((v) => clean(v).toLowerCase(), z.string().email('Enter a valid admin email.').max(255)),
  password: z.string().min(12, 'Admin password must be at least 12 characters.').max(200),
  role: z.enum([ADMIN_ROLES.SUPER_ADMIN, ADMIN_ROLES.PAYMENT_VERIFIER, ADMIN_ROLES.REGISTRATION_MANAGER]),
});

export function parseCreateAdminInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Invalid admin payload.');
  }
  const res = createAdminSchema.safeParse({
    name: body.name,
    username: body.username ?? '',
    email: body.email,
    password: String(body.password || ''),
    role: body.role || ADMIN_ROLES.PAYMENT_VERIFIER,
  });
  if (!res.success) {
    throw new AppError(400, res.error.issues[0]?.message || 'Check admin account details.');
  }
  return res.data;
}

const updateAdminSchema = z.object({
  name: z.preprocess(clean, z.string().min(2).max(120)).optional(),
  role: z.enum([ADMIN_ROLES.SUPER_ADMIN, ADMIN_ROLES.PAYMENT_VERIFIER, ADMIN_ROLES.REGISTRATION_MANAGER]).optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(12, 'Password must be at least 12 characters.').max(200).optional(),
});

export function parseUpdateAdminInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Invalid admin update payload.');
  }
  const normalized = {};
  if (body.name !== undefined) normalized.name = body.name;
  if (body.role !== undefined) normalized.role = body.role;
  if (body.is_active !== undefined) normalized.is_active = Boolean(body.is_active);
  if (body.password !== undefined && String(body.password) !== '') normalized.password = String(body.password);

  const res = updateAdminSchema.safeParse(normalized);
  if (!res.success || Object.keys(res.data).length === 0) {
    throw new AppError(400, res.error?.issues[0]?.message || 'Provide at least one admin field to update.');
  }
  return res.data;
}
