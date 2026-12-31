import crypto from 'node:crypto';
import { AppError } from '../utils/errors.js';
import { sanitizeTextInput, timingSafeEqualStr } from '../utils/security.js';

// Avoid visually ambiguous characters (0/O/1/I/L) for mobile clarity
const CAPTCHA_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const DEFAULT_CAPTCHA_TTL_SECONDS = 300;
const CHALLENGE_KEY_PREFIX = 'captcha:';

function hashAnswer(answer, secret) {
  return crypto
    .createHmac('sha256', String(secret || 'ez27-captcha-key'))
    .update(String(answer || '').toUpperCase())
    .digest('hex');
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
    `<rect width="${width}" height="${height}" rx="12" fill="#12141C"/>`,
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="11" fill="none" stroke="#C4A3FF" stroke-opacity="0.25"/>`,
    ...dots,
    ...lines,
    ...glyphs,
    '</svg>',
  ].join('');

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

export function createCaptchaService({ config, cacheService, forceEnable = false } = {}) {
  const required = !config.isTest || Boolean(forceEnable);

  function isRequired() {
    return required;
  }

  async function issueChallenge() {
    const code = generateCaptchaCode(5);
    const captchaId = crypto.randomUUID();
    const answerHash = hashAnswer(code, config.captchaSecret);

    await cacheService.setJson(
      `${CHALLENGE_KEY_PREFIX}${captchaId}`,
      { answerHash, createdAt: Date.now() },
      DEFAULT_CAPTCHA_TTL_SECONDS,
    );

    return {
      captcha_id: captchaId,
      image_data_url: renderCaptchaSvg(code),
      expires_in_seconds: DEFAULT_CAPTCHA_TTL_SECONDS,
    };
  }

  async function verifyAndConsume({ captchaId, captchaAnswer }) {
    const cleanId = sanitizeTextInput(captchaId);
    const cleanAnswer = sanitizeTextInput(captchaAnswer).replace(/\s+/g, '').toUpperCase();

    if (!cleanId || !cleanAnswer) {
      throw new AppError(400, 'Please enter the security verification code shown in the image.');
    }

    const stored = await cacheService.consumeOnce(`${CHALLENGE_KEY_PREFIX}${cleanId}`);
    if (!stored || !stored.answerHash) {
      throw new AppError(400, 'Security verification code expired or already used. Please try the refreshed code.');
    }

    const candidateHash = hashAnswer(cleanAnswer, config.captchaSecret);
    if (!timingSafeEqualStr(candidateHash, stored.answerHash)) {
      throw new AppError(400, 'Incorrect verification code. Please solve the new code and try again.');
    }

    return true;
  }

  /**
   * Pre-verify CAPTCHA for immediate UI confirmation without removing single-use protection:
   * a wrong guess consumes/invalidates the challenge immediately so brute-force is blocked,
   * while a valid check retains the token briefly for final submit consumption.
   */
  async function verifyPreview({ captchaId, captchaAnswer }) {
    const cleanId = sanitizeTextInput(captchaId);
    const cleanAnswer = sanitizeTextInput(captchaAnswer).replace(/\s+/g, '').toUpperCase();

    if (!cleanId || !cleanAnswer) {
      throw new AppError(400, 'Please enter the security verification code shown in the image.');
    }

    const key = `${CHALLENGE_KEY_PREFIX}${cleanId}`;
    const stored = await cacheService.consumeOnce(key);
    if (!stored || !stored.answerHash) {
      throw new AppError(400, 'Security verification code expired or already used. Please solve the new code.');
    }

    const candidateHash = hashAnswer(cleanAnswer, config.captchaSecret);
    if (!timingSafeEqualStr(candidateHash, stored.answerHash)) {
      throw new AppError(400, 'Incorrect verification code. Please try the refreshed code.');
    }

    await cacheService.setJson(
      key,
      { answerHash: stored.answerHash, createdAt: stored.createdAt, preVerified: true },
      DEFAULT_CAPTCHA_TTL_SECONDS,
    );

    return { ok: true, verified: true, captcha_id: cleanId };
  }

  return {
    isRequired,
    issueChallenge,
    verifyPreview,
    verifyAndConsume,
  };
}
