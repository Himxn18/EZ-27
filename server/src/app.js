import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createAuthMiddleware } from './middleware/auth.js';
import { createRateLimiters } from './middleware/rateLimit.js';
import { createAdminAuthRouter } from './routes/adminAuthRoutes.js';
import { createAdminDashboardRouter } from './routes/adminDashboardRoutes.js';
import { createAdminPaymentRouter } from './routes/adminPaymentRoutes.js';
import { createCaptchaRouter } from './routes/captchaRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import { createPaymentRouter } from './routes/paymentRoutes.js';
import { createRegistrationRouter } from './routes/registrationRoutes.js';
import { createAdminAuthService } from './services/adminAuthService.js';
import { createCacheService } from './services/cacheService.js';
import { createCaptchaService } from './services/captchaService.js';
import { createDashboardService } from './services/dashboardService.js';
import { createEmailService } from './services/emailService.js';
import { createPaymentService } from './services/paymentService.js';
import { createRegistrationService } from './services/registrationService.js';
import { createTicketService } from './services/ticketService.js';
import { createVerificationService } from './services/verificationService.js';
import { AppError } from './utils/errors.js';

export function createApp({
  pool,
  config,
  qrTtlMs,
  minUtrSubmitDelayMs,
  emailOptions = {},
  rateLimitOptions = {},
  cacheService: injectedCacheService = null,
  captchaOptions = {},
} = {}) {
  const app = express();
  const limiters = createRateLimiters(config.isTest, rateLimitOptions);
  const authMiddleware = createAuthMiddleware({ pool, config });
  const allowedOriginSet = new Set(config.allowedOrigins);

  const cacheService = injectedCacheService || createCacheService({ redisUrl: config.redisUrl });
  const captchaService = createCaptchaService({
    config,
    cacheService,
    forceEnable: Boolean(captchaOptions.forceEnable),
  });

  const ticketService = createTicketService({ pool, config });
  const emailService = createEmailService({ pool, config, ticketService, ...emailOptions });
  const registrationService = createRegistrationService({
    pool,
    emailService,
    cacheService,
    captchaService,
  });
  const paymentService = createPaymentService({
    pool,
    config,
    qrTtlMs,
    minUtrSubmitDelayMs,
    emailService,
    cacheService,
    captchaService,
  });
  const adminAuthService = createAdminAuthService({ pool, config });
  const verificationService = createVerificationService({ pool, emailService, cacheService });
  const dashboardService = createDashboardService({ pool, cacheService });

  const registrationRouter = createRegistrationRouter({
    registrationService,
    paymentService,
    ticketService,
    authMiddleware,
    rateLimiters: limiters,
  });
  const paymentRouter = createPaymentRouter({
    paymentService,
    authMiddleware,
    rateLimiters: limiters,
  });
  const captchaRouter = createCaptchaRouter({
    captchaService,
    rateLimiters: limiters,
  });
  const adminAuthRouter = createAdminAuthRouter({
    adminAuthService,
    authMiddleware,
    rateLimiters: limiters,
  });
  const adminDashboardRouter = createAdminDashboardRouter({
    dashboardService,
    authMiddleware,
  });
  const adminPaymentRouter = createAdminPaymentRouter({
    pool,
    verificationService,
    emailService,
    ticketService,
    authMiddleware,
  });

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOriginSet.has(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'Origin not allowed by CORS.'));
      },
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    }),
  );
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', limiters.generalApiLimiter);
  app.use('/api/health', createHealthRouter({ pool, cacheService }));
  app.use('/api/captcha', captchaRouter);
  app.use('/api/events', createEventRouter({ pool, cacheService }));
  app.use('/api/payments', paymentRouter);

  // Structured REST registration routes + legacy path aliases
  app.use('/api/registrations', registrationRouter);
  app.use('/api/register', registrationRouter);
  app.use('/api/reg', registrationRouter);

  // Admin auth, dashboard & verification routes
  app.use('/api/admin', adminAuthRouter);
  app.use('/api/admin', adminDashboardRouter);
  app.use('/api/admin', adminPaymentRouter);

  app.use((_req, _res, next) => {
    next(new AppError(404, 'Not found'));
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    if (err?.code === '22P02') {
      return res.status(400).json({ error: 'Invalid identifier format.' });
    }
    if (err instanceof AppError) {
      const payload = { error: err.message };
      if (err.details) payload.details = err.details;
      return res.status(err.statusCode).json(payload);
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request payload too large.' });
    }
    console.error('[api] Unhandled error:', err?.message || err);
    return res.status(500).json({ error: 'Something went wrong. Try again.' });
  });

  app.locals.emailService = emailService;
  app.locals.ticketService = ticketService;
  app.locals.cacheService = cacheService;
  app.locals.captchaService = captchaService;
  return app;
}
