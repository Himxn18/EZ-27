import { withTransaction } from '../db/pool.js';
import { adminRepository } from '../repositories/adminRepository.js';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { parseAdminLoginInput } from '../schemas/adminAuthSchema.js';
import { AppError } from '../utils/errors.js';
import { ROLE_PERMISSIONS, signAdminJwt, verifyPassword } from '../utils/security.js';

// Precomputed valid bcrypt hash ($2b$10 dummy) for timing-safe comparison when identifier is unknown
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8u1uC6oW1oH1sC9U6q2H1H9t8Q4C7a';

function serializeAdmin(admin) {
  return {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    email: admin.email,
    role: admin.role,
    permissions: Array.from(ROLE_PERMISSIONS[admin.role] || []),
    is_active: Boolean(admin.is_active),
    created_at: admin.created_at,
  };
}

export function createAdminAuthService({ pool, config }) {
  async function login(rawBody, { ipAddress = null } = {}) {
    const { identifier, password } = parseAdminLoginInput(rawBody);

    const admin = await adminRepository.findAdminByIdentifier(pool, identifier);
    const passwordMatches = await verifyPassword(
      password,
      admin ? admin.password_hash : DUMMY_BCRYPT_HASH,
    );

    if (!admin || !passwordMatches) {
      await registrationRepository.insertAuditLog(pool, {
        adminId: admin?.id || null,
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'admin',
        entityId: admin?.id || identifier,
        newValue: { identifier },
        ipAddress,
      });
      throw new AppError(401, 'Invalid email/username or password.');
    }

    if (!admin.is_active) {
      throw new AppError(403, 'This admin account is deactivated.');
    }

    const token = signAdminJwt(admin, config);
    await registrationRepository.insertAuditLog(pool, {
      adminId: admin.id,
      action: 'ADMIN_LOGIN',
      entityType: 'admin',
      entityId: admin.id,
      newValue: { email: admin.email, role: admin.role },
      ipAddress,
    });

    return {
      token,
      access_token: token,
      token_type: 'Bearer',
      expires_in: config.jwtExpiresIn,
      admin: serializeAdmin(admin),
    };
  }

  async function logout({ admin, tokenPayload, ipAddress = null }) {
    if (!tokenPayload?.jti) {
      return { ok: true };
    }
    const expiresAt = tokenPayload.exp
      ? new Date(tokenPayload.exp * 1000).toISOString()
      : new Date(Date.now() + 8 * 3600 * 1000).toISOString();

    await withTransaction(pool, async (client) => {
      await adminRepository.revokeToken(client, {
        jti: tokenPayload.jti,
        adminId: admin.id,
        expiresAt,
      });
      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        action: 'ADMIN_LOGOUT',
        entityType: 'admin',
        entityId: admin.id,
        newValue: { jti: tokenPayload.jti },
        ipAddress,
      });
    });

    return { ok: true, message: 'Signed out successfully.' };
  }

  function getMe(admin) {
    return serializeAdmin(admin);
  }

  return {
    login,
    logout,
    getMe,
  };
}
