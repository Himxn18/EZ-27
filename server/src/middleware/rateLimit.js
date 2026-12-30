import { rateLimit } from 'express-rate-limit';

export function createRateLimiters(isTest = false, options = {}) {
  const forceEnable = Boolean(options.forceEnable);
  const skipWhenDisabled = () => Boolean(isTest && !forceEnable);

  return {
    generalApiLimiter: rateLimit({
      windowMs: options.windowMs || 60 * 1000,
      max: options.generalMax || 120,
      standardHeaders: true,
      legacyHeaders: false,
      skip: skipWhenDisabled,
      message: { error: 'Too many requests. Please wait a moment and try again.' },
    }),
    registrationLimiter: rateLimit({
      windowMs: options.windowMs || 60 * 1000,
      max: options.registrationMax || 15,
      standardHeaders: true,
      legacyHeaders: false,
      skip: skipWhenDisabled,
      message: { error: 'Too many registration attempts. Please wait a minute.' },
    }),
    paymentLimiter: rateLimit({
      windowMs: options.windowMs || 60 * 1000,
      max: options.paymentMax || 20,
      standardHeaders: true,
      legacyHeaders: false,
      skip: skipWhenDisabled,
      message: { error: 'Too many payment requests. Please wait a minute.' },
    }),
    adminLoginLimiter: rateLimit({
      windowMs: options.loginWindowMs || 15 * 60 * 1000,
      max: options.loginMax || 15,
      standardHeaders: true,
      legacyHeaders: false,
      skip: skipWhenDisabled,
      message: { error: 'Too many failed login attempts. Try again in 15 minutes.' },
    }),
  };
}
