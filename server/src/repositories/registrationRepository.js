const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const registrationRepository = {
  async acquireAdvisoryLock(client, key) {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [String(key)]);
  },

  async findEventById(client, eventId) {
    const res = await client.query('SELECT * FROM events WHERE id = $1 LIMIT 1', [eventId]);
    return res.rows[0] || null;
  },

  async findActiveRegistrationByEmailOrPhone(client, eventId, email, phoneNumber) {
    const res = await client.query(
      `
      SELECT r.id, r.registration_number
      FROM registrations r
      JOIN users u ON u.id = r.user_id
      WHERE r.event_id = $1
        AND r.registration_status NOT IN ('CANCELLED', 'REJECTED')
        AND (LOWER(u.email) = LOWER($2) OR u.phone_number = $3)
      LIMIT 1;
      `,
      [eventId, email, phoneNumber],
    );
    return res.rows[0] || null;
  },

  async upsertUser(client, input) {
    const res = await client.query(
      `
      INSERT INTO users (full_name, email, phone_number, college_name, course, state, city)
      VALUES ($1, LOWER($2), $3, $4, $5, $6, $7)
      ON CONFLICT (email) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        phone_number = EXCLUDED.phone_number,
        college_name = EXCLUDED.college_name,
        course = CASE WHEN EXCLUDED.course <> '' THEN EXCLUDED.course ELSE users.course END,
        state = CASE WHEN EXCLUDED.state <> '' THEN EXCLUDED.state ELSE users.state END,
        city = CASE WHEN EXCLUDED.city <> '' THEN EXCLUDED.city ELSE users.city END,
        updated_at = NOW()
      RETURNING *;
      `,
      [
        input.full_name,
        input.email,
        input.phone_number,
        input.college_name,
        input.course || '',
        input.state || '',
        input.city || '',
      ],
    );
    return res.rows[0];
  },

  async createTeam(client, { teamName, leaderId, leaderName, eventId, memberNames }) {
    const teamRes = await client.query(
      `
      INSERT INTO teams (team_name, team_leader_id, event_id)
      VALUES ($1, $2, $3)
      RETURNING *;
      `,
      [teamName, leaderId, eventId],
    );
    const team = teamRes.rows[0];

    await client.query(
      `
      INSERT INTO team_members (team_id, user_id, member_name, member_role)
      VALUES ($1, $2, $3, 'LEADER');
      `,
      [team.id, leaderId, leaderName],
    );

    for (const memberName of memberNames) {
      await client.query(
        `
        INSERT INTO team_members (team_id, user_id, member_name, member_role)
        VALUES ($1, NULL, $2, 'MEMBER');
        `,
        [team.id, memberName],
      );
    }

    return team;
  },

  async allocateHallTicketNumber(client) {
    const seqRes = await client.query("SELECT nextval('hall_ticket_seq') AS seq_no");
    const seqNo = String(seqRes.rows[0].seq_no).padStart(5, '0');
    return `EZ27-R${seqNo}`;
  },

  async createRegistration(client, data) {
    const res = await client.query(
      `
      INSERT INTO registrations (
        registration_number,
        user_id,
        event_id,
        team_id,
        registration_status,
        payment_status,
        total_amount,
        verified_at,
        hall_ticket_number,
        access_token_hash,
        is_test
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *;
      `,
      [
        data.registrationNumber,
        data.userId,
        data.eventId,
        data.teamId || null,
        data.registrationStatus,
        data.paymentStatus,
        data.totalAmount,
        data.verifiedAt || null,
        data.hallTicketNumber || null,
        data.accessTokenHash,
        Boolean(data.isTest),
      ],
    );
    return res.rows[0];
  },

  async createPayment(client, data) {
    const res = await client.query(
      `
      INSERT INTO payments (
        registration_id,
        payment_reference,
        expected_amount,
        submitted_amount,
        payment_method,
        payment_status,
        verified_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
      `,
      [
        data.registrationId,
        data.paymentReference,
        data.expectedAmount,
        data.submittedAmount ?? null,
        data.paymentMethod,
        data.paymentStatus,
        data.verifiedAt || null,
      ],
    );
    return res.rows[0];
  },

  async insertAuditLog(client, data) {
    await client.query(
      `
      INSERT INTO audit_logs (
        admin_id,
        registration_id,
        action,
        entity_type,
        entity_id,
        old_value,
        new_value,
        ip_address,
        idempotency_key
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9)
      ON CONFLICT (idempotency_key) DO NOTHING;
      `,
      [
        data.adminId || null,
        data.registrationId || null,
        data.action,
        data.entityType,
        String(data.entityId),
        data.oldValue ? JSON.stringify(data.oldValue) : null,
        data.newValue ? JSON.stringify(data.newValue) : null,
        data.ipAddress || null,
        data.idempotencyKey || null,
      ],
    );
  },

  async findAccessAuthByIdentifier(client, identifier) {
    const cleanId = String(identifier || '').trim();
    if (!cleanId) return null;
    const isUuid = UUID_RE.test(cleanId);
    const res = await client.query(
      isUuid
        ? 'SELECT id, registration_number, access_token_hash FROM registrations WHERE id = $1 OR registration_number = $2 LIMIT 1'
        : 'SELECT id, registration_number, access_token_hash FROM registrations WHERE registration_number = $1 LIMIT 1',
      isUuid ? [cleanId, cleanId] : [cleanId],
    );
    return res.rows[0] || null;
  },

  async findRegistrationDetailByUuid(client, registrationUuid) {
    const res = await client.query(
      `
      SELECT
        r.id AS registration_uuid,
        r.registration_number,
        r.user_id,
        r.event_id,
        r.team_id,
        r.registration_status,
        r.payment_status,
        r.total_amount,
        r.registered_at,
        r.verified_at AS reg_verified_at,
        r.hall_ticket_number,
        r.hall_ticket_path,
        r.is_test,
        u.full_name,
        u.email,
        u.phone_number,
        u.college_name,
        u.course,
        u.state,
        u.city,
        e.event_code,
        e.event_name,
        e.event_category,
        e.registration_fee,
        e.group_fee,
        e.per_member,
        e.registration_type,
        t.team_name,
        p.id AS payment_id,
        p.payment_reference,
        p.upi_transaction_id,
        p.expected_amount,
        p.submitted_amount,
        p.payment_method,
        p.payment_app,
        p.payment_status AS latest_payment_status,
        p.upi_uri,
        p.qr_generated_at,
        p.qr_invalidated_at,
        p.expires_at,
        p.transaction_date,
        p.submitted_at AS payment_submitted_at,
        p.verified_at AS payment_verified_at,
        p.rejection_reason,
        p.created_at AS payment_created_at
      FROM registrations r
      JOIN users u ON u.id = r.user_id
      JOIN events e ON e.id = r.event_id
      LEFT JOIN teams t ON t.id = r.team_id
      LEFT JOIN LATERAL (
        SELECT *
        FROM payments pay
        WHERE pay.registration_id = r.id
        ORDER BY pay.created_at DESC
        LIMIT 1
      ) p ON TRUE
      WHERE r.id = $1
      LIMIT 1;
      `,
      [registrationUuid],
    );

    const row = res.rows[0];
    if (!row) return null;

    let members = [];
    if (row.team_id) {
      const memberRes = await client.query(
        `
        SELECT id, user_id, member_name, member_role, created_at
        FROM team_members
        WHERE team_id = $1
        ORDER BY CASE WHEN member_role = 'LEADER' THEN 0 ELSE 1 END, created_at ASC;
        `,
        [row.team_id],
      );
      members = memberRes.rows;
    }

    return { row, members };
  },
};
