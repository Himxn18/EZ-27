import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { sanitizeTextInput as cleanText } from '../utils/security.js';

const optionalShortString = (max) =>
  z.preprocess(
    (v) => (v === undefined || v === null ? '' : cleanText(v)),
    z.string().max(max),
  );

const requiredShortString = (label, min, max) =>
  z.preprocess(
    cleanText,
    z
      .string()
      .min(min, `${label} must be at least ${min} characters.`)
      .max(max, `${label} must be at most ${max} characters.`),
  );

const normalizeMembers = (raw) => {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') return item.trim().slice(0, 120);
      if (item && typeof item === 'object') {
        return cleanText(item.full_name || item.name).slice(0, 120);
      }
      return '';
    })
    .filter(Boolean);
};

const normalizedPayloadSchema = z.object({
  event_id: z.coerce
    .number({ invalid_type_error: 'Please select a valid event.' })
    .int('Event ID must be an integer.')
    .positive('Please select a valid event.'),
  full_name: requiredShortString('Full name', 2, 120),
  email: z.preprocess(
    (v) => cleanText(v).toLowerCase(),
    z.string().email('Enter a valid email address.').max(255),
  ),
  phone_number: z.preprocess(
    (v) => cleanText(v).replace(/[\s-]/g, '').replace(/^\+91/, ''),
    z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
  ),
  college_name: requiredShortString('College name', 2, 160),
  course: optionalShortString(160),
  state: optionalShortString(100),
  city: optionalShortString(100),
  team_name: optionalShortString(120),
  team_members: z.preprocess(normalizeMembers, z.array(z.string().min(2).max(120)).max(29)),
});

/**
 * Normalize both structured REST payloads (`full_name`, `phone_number`, `event_id`, `team_name`)
 * and existing React modal payloads (`name`, `mobile`, `college`, `eventId`, `team`, `members`).
 */
export function parseRegistrationInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Invalid registration payload.');
  }

  const normalized = {
    event_id: body.event_id ?? body.eventId,
    full_name: body.full_name ?? body.name,
    email: body.email,
    phone_number: body.phone_number ?? body.mobile ?? body.phone,
    college_name: body.college_name ?? body.college,
    course: body.course ?? '',
    state: body.state ?? '',
    city: body.city ?? '',
    team_name: body.team_name ?? body.team ?? '',
    team_members: body.team_members ?? body.members ?? [],
  };

  const result = normalizedPayloadSchema.safeParse(normalized);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new AppError(400, firstIssue?.message || 'Check your registration details.', {
      fields: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  return result.data;
}
