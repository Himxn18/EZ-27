import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const ADMIN_ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  PAYMENT_VERIFIER: 'PAYMENT_VERIFIER',
  REGISTRATION_MANAGER: 'REGISTRATION_MANAGER',
});

export const ROLE_PERMISSIONS = Object.freeze({
  SUPER_ADMIN: new Set([
    'view_dashboard',
    'manage_registrations',
    'verify_payments',
    'manage_events',
    'manage_admins',
    'export_csv',
    'resend_tickets',
    'delete_registrations',
  ]),
  PAYMENT_VERIFIER: new Set([
    'view_dashboard',
    'verify_payments',
    'export_csv',
    'resend_tickets',
  ]),
  REGISTRATION_MANAGER: new Set([
    'view_dashboard',
    'manage_registrations',
    'manage_events',
    'export_csv',
    'resend_tickets',
  ]),
});

export function roleHasPermission(role, permission) {
  return Boolean(ROLE_PERMISSIONS[role]?.has(permission));
}

export async function hashPassword(plainText) {
  return bcrypt.hash(String(plainText), 12);
}

export async function verifyPassword(plainText, passwordHash) {
  return bcrypt.compare(String(plainText), String(passwordHash));
}

export function signAdminJwt(admin, config) {
  return jwt.sign(
    {
      jti: crypto.randomUUID(),
      sub: admin.id,
      email: admin.email,
      username: admin.username,
      name: admin.name,
      role: admin.role,
      typ: 'admin',
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );
}

export function verifyAdminJwt(token, config) {
  const payload = jwt.verify(String(token || ''), config.jwtSecret);
  if (!payload || payload.typ !== 'admin' || !payload.sub) {
    throw new Error('Invalid admin token');
  }
  return payload;
}

export function generateAccessToken() {
  return crypto.randomBytes(24).toString('hex');
}

export function hashAccessToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function timingSafeEqualStr(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

/** Strip null bytes and ASCII control characters before validation/storage. */
export function sanitizeTextInput(value) {
  return Array.from(String(value ?? ''), (ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127 ? ' ' : ch;
  })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Escape spreadsheet formula characters before quoting CSV cells. */
export function csvCell(value) {
  const safe = String(value ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""');
  return `"${safe}"`;
}
