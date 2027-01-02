import crypto from 'node:crypto';
import { AppError } from '../utils/errors.js';
import { sanitizeTextInput, timingSafeEqualStr } from '../utils/security.js';

// Avoid visually ambiguous characters (0/O/1/I/L) for mobile clarity
const CAPTCHA_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const DEFAULT_CAPTCHA_TTL_SECONDS = 300;
const SPENT_KEY_PREFIX = 'captcha:spent:';
const MAX_LOCAL_SPENT = 5000;

function signChallenge(uid, expiresAtMs, answer, secret) {
  return crypto
    .createHmac('sha256', String(secret || 'ez27-captcha-key'))
    .update(`${uid}.${expiresAtMs}.${String(answer || '').toUpperCase()}`)
    .digest('hex')
    .slice(0, 32);
}

function generateCaptchaCode(length = 5) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const idx = crypto.randomInt(0, CAPTCHA_ALPHABET.length);
    out += CAPTCHA_ALPHABET[idx];
  }
  return out;
}

function renderCaptchaSvg(code) {
  const width = 200;
  const height = 62;
  const colors = ['#FFFFFF', '#D8B4FE', '#9BB4FF', '#F2A6D0', '#6EE7B7'];

  const lines = [];
  for (let i = 0; i < 6; i += 1) {
    const x1 = crypto.randomInt(0, 40);
    const y1 = crypto.randomInt(6, height - 6);
    const cx = crypto.randomInt(50, 150);
    const cy = crypto.randomInt(4, height - 4);
    const x2 = crypto.randomInt(width - 40, width);
    const y2 = crypto.randomInt(6, height - 6);
    const stroke = colors[i % colors.length];
    lines.push(
      `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-opacity="0.24" stroke-width="1.4"/>`,
    );
  }

  const dots = [];
  for (let i = 0; i < 24; i += 1) {
    const cx = crypto.randomInt(6, width - 6);
    const cy = crypto.randomInt(6, height - 6);
    const r = (crypto.randomInt(10, 24) / 10).toFixed(1);
    dots.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#C4A3FF" fill-opacity="0.25"/>`);
  }

  const glyphs = [];
  for (let i = 0; i < code.length; i += 1) {
    const x = 28 + i * 33 + crypto.randomInt(-3, 4);
    const y = 41 + crypto.randomInt(-5, 6);
    const angle = crypto.randomInt(-18, 19);
    const fill = colors[i % colors.length];
    const size = crypto.randomInt(24, 29);
    glyphs.push(
      `<text x="${x}" y="${y}" transform="rotate(${angle} ${x} ${y})" font-family="'Courier New', monospace" font-weight="800" font-size="${size}" fill="${fill}" letter-spacing="1">${code[i]}</text>`,
    );
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" rx="12" fill="#0B1024"/>`,
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="11" fill="none" stroke="#C4A3FF" stroke-opacity="0.32"/>`,
    ...dots,
    ...lines,
    ...glyphs,
    '</svg>',
  ].join('');

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

export function createCaptchaService({ config, cacheService, forceEnable = false } = {}) {
  const required = !config.isTest || Boolean(forceEnable);
  const localSpent = new Map();

  function isRequired() {
    return required;
  }

  function sweepLocalSpent() {
    const now = Date.now();
    for (const [k, exp] of localSpent.entries()) {
      if (exp <= now) localSpent.delete(k);
    }
    while (localSpent.size > MAX_LOCAL_SPENT) {
      const oldest = localSpent.keys().next().value;
      if (oldest === undefined) break;
      localSpent.delete(oldest);
    }
  }

  function rememberLocalSpent(uid, expiresAtMs) {
    sweepLocalSpent();
    localSpent.set(uid, expiresAtMs);
  }

  function isLocalSpent(uid) {
    const exp = localSpent.get(uid);
    if (!exp) return false;
    if (exp <= Date.now()) {
      localSpent.delete(uid);
      return false;
    }
    return true;
  }

  /** Build a signed, self-contained CAPTCHA challenge with zero Redis latency on issue. */
  function issueChallengeSync() {
    const code = generateCaptchaCode(5);
    const uid = crypto.randomBytes(10).toString('hex');
    const expiresAtMs = Date.now() + DEFAULT_CAPTCHA_TTL_SECONDS * 1000;
    const sig = signChallenge(uid, expiresAtMs, code, config.captchaSecret);

    return {
      captcha_id: `${uid}.${expiresAtMs}.${sig}`,
      image_data_url: renderCaptchaSvg(code),
      expires_in_seconds: DEFAULT_CAPTCHA_TTL_SECONDS,
    };
  }

  async function issueChallenge() {
    return issueChallengeSync();
  }

  function parseChallengeId(captchaId) {
    const cleanId = sanitizeTextInput(captchaId);
    const parts = cleanId.split('.');
    if (parts.length !== 3) return null;
    const [uid, expStr, sig] = parts;
    const expiresAtMs = Number.parseInt(expStr, 10);
    if (!/^[a-f0-9]{16,32}$/i.test(uid) || !Number.isFinite(expiresAtMs) || !/^[a-f0-9]{32}$/i.test(sig)) {
      return null;
    }
    return { cleanId, uid, expiresAtMs, sig };
  }

  function mismatchError(message) {
    return new AppError(400, message, {
      captcha_mismatch: true,
      next_challenge: issueChallengeSync(),
    });
  }

  async function markSpent(uid, expiresAtMs) {
    const ttlSeconds = Math.max(1, Math.ceil((expiresAtMs - Date.now()) / 1000));
    rememberLocalSpent(uid, expiresAtMs);
    if (typeof cacheService?.claimOnce === 'function') {
      await cacheService.claimOnce(`${SPENT_KEY_PREFIX}${uid}`, ttlSeconds);
    } else if (typeof cacheService?.setJson === 'function') {
      await cacheService.setJson(`${SPENT_KEY_PREFIX}${uid}`, { spent: true }, ttlSeconds);
    }
  }

  async function validateChallengeAndAnswer({ captchaId, captchaAnswer }) {
    const cleanAnswer = sanitizeTextInput(captchaAnswer).replace(/\s+/g, '').toUpperCase();
    const parsed = parseChallengeId(captchaId);

    if (!parsed || !cleanAnswer) {
      throw mismatchError('Please enter the 5-character security code shown in the image.');
    }

    const { uid, expiresAtMs, sig } = parsed;
    if (Date.now() > expiresAtMs) {
      throw mismatchError('Security code expired. Please enter the refreshed code.');
    }

    if (isLocalSpent(uid)) {
      throw mismatchError('Security code already used or expired. Please enter the refreshed code.');
    }

    const expectedSig = signChallenge(uid, expiresAtMs, cleanAnswer, config.captchaSecret);
    if (!timingSafeEqualStr(expectedSig, sig)) {
      // Spend immediately so brute-forcing a single challenge image is blocked
      await markSpent(uid, expiresAtMs);
      throw mismatchError('Incorrect verification code. A new code has been loaded.');
    }

    return parsed;
  }

  async function verifyAndConsume({ captchaId, captchaAnswer }) {
    const { uid, expiresAtMs } = await validateChallengeAndAnswer({ captchaId, captchaAnswer });
    const ttlSeconds = Math.max(1, Math.ceil((expiresAtMs - Date.now()) / 1000));
    const spentKey = `${SPENT_KEY_PREFIX}${uid}`;

    rememberLocalSpent(uid, expiresAtMs);

    const claimed =
      typeof cacheService?.claimOnce === 'function'
        ? await cacheService.claimOnce(spentKey, ttlSeconds)
        : !(await cacheService?.getJson(spentKey))?.hit &&
          Boolean(await cacheService?.setJson(spentKey, { spent: true }, ttlSeconds));

    if (!claimed) {
      throw mismatchError('Security code already used or expired. Please enter the refreshed code.');
    }

    return true;
  }

  /**
   * Instant pre-verify for UI auto-check (< 1ms crypto + L1 spend verification):
   * wrong guesses invalidate the challenge immediately and return `next_challenge` inline,
   * while `verifyAndConsume` enforces atomic Redis SET NX on actual submission.
   */
  async function verifyPreview({ captchaId, captchaAnswer }) {
    const { cleanId } = await validateChallengeAndAnswer({ captchaId, captchaAnswer });
    return { ok: true, verified: true, captcha_id: cleanId };
  }

  return {
    isRequired,
    issueChallenge,
    verifyPreview,
    verifyAndConsume,
  };
}
