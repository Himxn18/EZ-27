import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function normalizeHttpOrigin(raw) {
  try {
    const parsed = new URL(String(raw).trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

/**
 * Validate PostgreSQL URI and normalize `sslmode=require` to `sslmode=verify-full`
 * for remote hosts so pg v8/v9 preserves strict TLS verification without deprecation warnings.
 */
export function normalizeDatabaseUrl(rawUrl) {
  const value = String(rawUrl || '').trim();
  if (!value) return '';
  if (!/^postgres(ql)?:\/\//i.test(value)) {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URI.');
  }
  const parsed = new URL(value);
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (!isLocal && parsed.searchParams.get('sslmode') === 'require') {
    parsed.searchParams.set('sslmode', 'verify-full');
  }
  return parsed.toString();
}

export function loadConfig(env = process.env) {
  const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase();
  const isProd = nodeEnv === 'production';
  const isTest = nodeEnv === 'test' || env.NO_LISTEN === '1';

  const port = Number.parseInt(String(env.PORT || '8787'), 10);
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port (1-65535).');
  }

  const siteUrlRaw = String(env.SITE_URL || 'http://localhost:5173').trim().replace(/\/+$/, '');
  const siteOrigin = normalizeHttpOrigin(siteUrlRaw);
  if (!siteOrigin) {
    throw new Error('SITE_URL must be a valid http(s) URL.');
  }

  const originList = [
    siteOrigin,
    ...String(env.ALLOWED_ORIGINS || env.CORS_ORIGINS || '')
      .split(',')
      .map(normalizeHttpOrigin)
      .filter(Boolean),
  ];
  if (isProd && !isTest) {
    originList.push(
      'https://esplendidez27.in',
      'https://www.esplendidez27.in',
      'https://esplendidez27-ebon.vercel.app',
    );
  }
  if (!isProd) {
    originList.push('http://localhost:5173', 'http://127.0.0.1:5173');
  }

  const jwtSecret = String(
    env.JWT_SECRET || env.SESSION_SECRET || (isTest ? 'test-jwt-secret-minimum-32-characters-long' : ''),
  ).trim();
  if (!isTest && jwtSecret.length < 32) {
    throw new Error('JWT_SECRET (or SESSION_SECRET) must be at least 32 characters long.');
  }

  const redisUrl = String(env.REDIS_URL || '').trim();
  const minDelaySecondsRaw =
    env.MIN_UTR_SUBMIT_DELAY_SECONDS !== undefined
      ? Number(env.MIN_UTR_SUBMIT_DELAY_SECONDS)
      : isTest
      ? 0
      : 10;
  const minUtrSubmitDelayMs = Number.isFinite(minDelaySecondsRaw) && minDelaySecondsRaw > 0
    ? Math.round(minDelaySecondsRaw * 1000)
    : 0;

  const databaseUrl = normalizeDatabaseUrl(env.DATABASE_URL);
  const ticketDirRaw = String(env.HALL_TICKET_DIR || 'instance/tickets').trim();
  const hallTicketDir = path.isAbsolute(ticketDirRaw)
    ? ticketDirRaw
    : path.resolve(serverRoot, ticketDirRaw);

  const alertRecipients = String(env.ORGANISER_ALERT_EMAILS || env.ADMIN_ALERT_EMAIL || env.SMTP_USER || '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  return Object.freeze({
    nodeEnv,
    isProd,
    isTest,
    port,
    siteUrl: siteUrlRaw,
    allowedOrigins: Array.from(new Set(originList)),
    databaseUrl,
    dbSslRejectUnauthorized: String(env.DB_SSL_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false',
    redisUrl,
    jwtSecret: jwtSecret || crypto.randomBytes(32).toString('hex'),
    captchaSecret: String(env.CAPTCHA_SECRET || jwtSecret || crypto.randomBytes(32).toString('hex')).trim(),
    jwtExpiresIn: String(env.JWT_EXPIRES_IN || '8h').trim(),
    payeeUpiId: String(env.PAYEE_UPI_ID || '9394692830@okbizaxis').trim(),
    payeeName: String(env.PAYEE_NAME || 'ESPLENDIDEZ 27').trim(),
    minUtrSubmitDelayMs,
    festName: String(env.FEST_NAME || "ESPLENDIDEZ '27").trim(),
    festDates: String(env.FEST_DATES || '21-23 Jan, 2027').trim(),
    festVenue: String(env.FEST_VENUE || 'Department of Engineering & Technology, USTM').trim(),
    mailProvider: String(env.MAIL_PROVIDER || 'smtp').trim().toLowerCase(),
    smtpHost: String(env.SMTP_HOST || 'smtp.gmail.com').trim(),
    smtpPort: Number.parseInt(String(env.SMTP_PORT || '465'), 10),
    smtpUser: String(env.SMTP_USER || '').trim(),
    smtpPass: String(env.SMTP_PASS || '').trim(),
    smtpFrom: String(
      env.SMTP_FROM || `"ESPLENDIDEZ '27 Organising Committee" <${env.SMTP_USER || 'esplendidez27@gmail.com'}>`,
    ).trim(),
    resendApiKey: String(env.RESEND_API_KEY || '').trim(),
    organiserAlertEmails: alertRecipients,
    hallTicketDir,
    seedAdmin: {
      name: String(env.SEED_ADMIN_NAME || 'Super Admin').trim(),
      username: String(env.SEED_ADMIN_USERNAME || env.ADMIN_USER || 'organiser').trim(),
      email: String(env.SEED_ADMIN_EMAIL || env.ADMIN_EMAIL || env.SMTP_USER || 'esplendidez27@gmail.com')
        .trim()
        .toLowerCase(),
      password: String(env.SEED_ADMIN_PASSWORD || env.ADMIN_PASSWORD || '').trim(),
    },
  });
}
