const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const adminRepository = {
  async findAdminByIdentifier(client, identifier) {
    const res = await client.query(
      `
      SELECT id, name, username, email, password_hash, role, is_active, created_at
      FROM admins
      WHERE LOWER(email) = LOWER($1) OR username = $1
      LIMIT 1;
      `,
      [String(identifier || '').trim()],
    );
    return res.rows[0] || null;
  },

  async findAdminById(client, adminId) {
    const res = await client.query(
      `
      SELECT id, name, username, email, role, is_active, created_at
      FROM admins
      WHERE id = $1
      LIMIT 1;
      `,
      [adminId],
    );
    return res.rows[0] || null;
  },

  async isTokenRevoked(client, jti) {
    if (!jti) return false;
    const res = await client.query('SELECT 1 FROM revoked_tokens WHERE jti = $1 LIMIT 1', [jti]);
    return res.rowCount > 0;
  },

  async revokeToken(client, { jti, adminId, expiresAt }) {
    await client.query(
      `
      INSERT INTO revoked_tokens (jti, admin_id, expires_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (jti) DO NOTHING;
      `,
      [jti, adminId, expiresAt],
    );
    await client.query('DELETE FROM revoked_tokens WHERE expires_at < NOW()');
  },

  async findAuditByIdempotencyKey(client, idempotencyKey) {
    if (!idempotencyKey) return null;
    const res = await client.query(
      'SELECT * FROM audit_logs WHERE idempotency_key = $1 LIMIT 1',
      [idempotencyKey],
    );
    return res.rows[0] || null;
  },

  /**
   * Resolve payment by payment UUID, `payment_reference`, registration UUID, or `registration_number`,
   * locking BOTH the owning registration and the target payment row (`FOR UPDATE`) to serialize concurrent approvals.
   */
  async lockPaymentAndRegistrationForUpdate(client, identifier) {
    const cleanId = String(identifier || '').trim();
    if (!cleanId) return null;
    const isUuid = UUID_RE.test(cleanId);

    const lookup = await client.query(
      isUuid
        ? `
          SELECT p.id AS payment_id, p.registration_id
          FROM payments p
          JOIN registrations r ON r.id = p.registration_id
          WHERE p.id = $1 OR p.payment_reference = $2 OR r.id = $1 OR r.registration_number = $2
          ORDER BY p.created_at DESC
          LIMIT 1;
        `
        : `
          SELECT p.id AS payment_id, p.registration_id
          FROM payments p
          JOIN registrations r ON r.id = p.registration_id
          WHERE p.payment_reference = $1 OR r.registration_number = $1
          ORDER BY p.created_at DESC
          LIMIT 1;
        `,
      isUuid ? [cleanId, cleanId] : [cleanId],
    );

    const target = lookup.rows[0];
    if (!target) return null;

    // Consistent lock order (registrations -> payments) prevents deadlocks across concurrent workers.
    const regRes = await client.query('SELECT * FROM registrations WHERE id = $1 FOR UPDATE', [
      target.registration_id,
    ]);
    const payRes = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [
      target.payment_id,
    ]);

    if (regRes.rowCount === 0 || payRes.rowCount === 0) return null;
    return {
      reg: regRes.rows[0],
      payment: payRes.rows[0],
    };
  },

  async findConflictingVerifiedOrSubmittedUtr(client, utr, registrationId) {
    const res = await client.query(
      `
      SELECT id, registration_id, payment_reference, payment_status
      FROM payments
      WHERE upi_transaction_id = $1
        AND payment_status IN ('SUBMITTED', 'VERIFIED')
        AND registration_id <> $2
      LIMIT 1;
      `,
      [utr, registrationId],
    );
    return res.rows[0] || null;
  },

  async findVerifiedPaymentForRegistration(client, registrationId) {
    const res = await client.query(
      `
      SELECT id, payment_reference
      FROM payments
      WHERE registration_id = $1 AND payment_status = 'VERIFIED'
      LIMIT 1;
      `,
      [registrationId],
    );
    return res.rows[0] || null;
  },

  async listPayments(client, { status = '', eventId = null, search = '', limit = 50, offset = 0 } = {}) {
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status.toUpperCase());
      conditions.push(`p.payment_status = $${params.length}`);
    }
    if (eventId) {
      params.push(Number(eventId));
      conditions.push(`r.event_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim().toLowerCase()}%`);
      const pIdx = params.length;
      conditions.push(
        `(LOWER(r.registration_number) LIKE $${pIdx} OR LOWER(p.payment_reference) LIKE $${pIdx} OR LOWER(COALESCE(p.upi_transaction_id, '')) LIKE $${pIdx} OR LOWER(u.full_name) LIKE $${pIdx} OR LOWER(u.email) LIKE $${pIdx})`,
      );
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit, offset);

    const res = await client.query(
      `
      SELECT
        p.id AS payment_id,
        p.payment_reference,
        p.upi_transaction_id,
        p.expected_amount,
        p.submitted_amount,
        p.payment_method,
        p.payment_status,
        p.transaction_date,
        p.submitted_at,
        p.verified_at,
        p.rejection_reason,
        p.created_at,
        r.id AS registration_uuid,
        r.registration_number,
        r.registration_status,
        r.hall_ticket_number,
        r.is_test,
        u.full_name,
        u.email,
        u.phone_number,
        u.college_name,
        e.id AS event_id,
        e.event_name,
        t.team_name
      FROM payments p
      JOIN registrations r ON r.id = p.registration_id
      JOIN users u ON u.id = r.user_id
      JOIN events e ON e.id = r.event_id
      LEFT JOIN teams t ON t.id = r.team_id
      ${whereSql}
      ORDER BY p.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length};
      `,
      params,
    );
    return res.rows;
  },
};
