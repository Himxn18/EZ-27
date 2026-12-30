import { adminRepository } from '../repositories/adminRepository.js';
import { paymentRepository } from '../repositories/paymentRepository.js';
import { AppError } from '../utils/errors.js';
import { hashAccessToken, roleHasPermission, timingSafeEqualStr, verifyAdminJwt } from '../utils/security.js';

export function extractBearerToken(req) {
  const auth = String(req.headers.authorization || '').trim();
  if (!auth) return '';
  return auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : auth;
}

export function createAuthMiddleware({ pool, config }) {
  async function resolveActiveAdmin(token) {
    if (!token) return null;
    let payload;
    try {
      payload = verifyAdminJwt(token, config);
    } catch {
      return null;
    }

    if (payload.jti) {
      const revoked = await adminRepository.isTokenRevoked(pool, payload.jti);
      if (revoked) return null;
    }

    const result = await pool.query(
      'SELECT id, name, username, email, role, is_active, created_at FROM admins WHERE id = $1 LIMIT 1',
      [payload.sub],
    );
    const admin = result.rows[0];
    if (!admin || !admin.is_active) return null;
    return { admin, payload };
  }

  async function requireAdmin(req, _res, next) {
    try {
      const token = extractBearerToken(req);
      if (!token) throw new AppError(401, 'Please sign in.');

      const resolved = await resolveActiveAdmin(token);
      if (!resolved) {
        throw new AppError(401, 'Session expired or invalid. Please sign in again.');
      }

      req.admin = resolved.admin;
      req.adminJwt = resolved.payload;
      next();
    } catch (err) {
      next(err);
    }
  }

  function requirePermission(permission) {
    return (req, _res, next) => {
      if (!req.admin) return next(new AppError(401, 'Please sign in.'));
      if (!roleHasPermission(req.admin.role, permission)) {
        return next(new AppError(403, 'Insufficient permissions for this action.'));
      }
      return next();
    };
  }

  async function requireParticipantOrAdmin(req, res, next) {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        throw new AppError(401, 'Authentication token is required.');
      }

      const targetIdentifier =
        req.params.id ||
        req.body?.registration_id ||
        req.body?.registration_number ||
        req.body?.regId ||
        req.body?.payment_reference ||
        req.body?.id;

      if (!targetIdentifier) {
        throw new AppError(400, 'Registration or payment identifier is required.');
      }

      const authRecord = await paymentRepository.findAccessAuthByPaymentOrRegIdentifier(
        pool,
        targetIdentifier,
      );
      if (!authRecord) {
        throw new AppError(404, 'Registration not found.');
      }

      const tokenHash = hashAccessToken(token);
      const participantMatch = timingSafeEqualStr(tokenHash, authRecord.access_token_hash);
      if (participantMatch) {
        res.locals.registrationAuth = authRecord;
        res.locals.isParticipant = true;
        return next();
      }

      const resolved = await resolveActiveAdmin(token);
      if (resolved) {
        req.admin = resolved.admin;
        req.adminJwt = resolved.payload;
        res.locals.registrationAuth = authRecord;
        return next();
      }

      throw new AppError(403, 'You are not authorised to view or modify this registration.');
    } catch (err) {
      next(err);
    }
  }

  return { requireAdmin, requirePermission, requireParticipantOrAdmin };
}
